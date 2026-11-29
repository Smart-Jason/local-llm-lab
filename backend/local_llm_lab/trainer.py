"""LoRA fine-tuning, written as a plain loop so every step can be shown live.

LoRA (Low-Rank Adaptation) freezes all of the model's weights and adds two small matrices
(A: d×r and B: r×d, with r tiny, e.g. 8) next to some weight matrices. Only A and B are trained.
B starts at zero, so at step 0 the model behaves exactly like the original. Afterwards,
the adapter can be switched off to compare "before" and "after" on the same base model.
"""

from __future__ import annotations

import contextlib
import json
import math
import re
import random
import threading
import time
import uuid
from dataclasses import asdict, dataclass, field
from pathlib import Path

from . import generate as gen
from . import hosted, models

DATASETS_DIR = Path(__file__).resolve().parents[2] / "datasets" / "presets"
MAX_LEN = 128
TARGET_MODULES = ["q_proj", "k_proj", "v_proj", "o_proj"]


# --- datasets -----------------------------------------------------------------


def _read_jsonl(path: Path) -> list[dict]:
    with open(path, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def list_datasets() -> list[dict]:
    out = []
    for meta_path in sorted(DATASETS_DIR.glob("*/meta.json")):
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        test = _read_jsonl(meta_path.parent / "test.jsonl")
        out.append({**meta, "examples": test[:3]})
    return out


def load_dataset(dataset_id: str) -> tuple[list[dict], list[dict]]:
    d = DATASETS_DIR / dataset_id
    if not (d / "meta.json").is_file():
        raise ValueError(f"Unknown dataset {dataset_id}")
    return _read_jsonl(d / "train.jsonl"), _read_jsonl(d / "test.jsonl")


def dataset_rows(dataset_id: str, split: str, offset: int, limit: int) -> dict:
    """One page of a preset dataset, for the Datasets page. Only preset ids are accepted."""
    if split not in ("train", "test"):
        raise ValueError(f"Unknown split {split}")
    if not any(p.parent.name == dataset_id for p in DATASETS_DIR.glob("*/meta.json")):
        raise ValueError(f"Unknown dataset {dataset_id}")
    rows = _read_jsonl(DATASETS_DIR / dataset_id / f"{split}.jsonl")
    offset = max(0, offset)
    limit = max(1, min(100, limit))
    return {"total": len(rows), "offset": offset, "rows": rows[offset : offset + limit]}


# --- run state ----------------------------------------------------------------


@dataclass
class TrainConfig:
    datasetId: str
    steps: int = 100
    learningRate: float = 2e-4
    rank: int = 8
    batchSize: int = 8


@dataclass
class TrainRun:
    id: str
    modelId: str
    config: TrainConfig
    status: str = "preparing"  # preparing | running | done | stopped | error
    phase: str = "tokenizing"
    steps: list[dict] = field(default_factory=list)
    evals: list[dict] = field(default_factory=list)
    samples: list[dict] = field(default_factory=list)
    samplePrompt: str = ""
    sampleReference: str = ""
    trainableParams: int = 0
    totalParams: int = 0
    adapterBytes: int = 0
    adapterPath: str = ""
    trainRows: int = 0
    device: str = ""
    formatEval: dict | None = None  # only for datasets with a checkable format
    error: str | None = None
    started: float = field(default_factory=time.time)
    finished: float | None = None

    def to_dict(self, since: int = 0) -> dict:
        d = asdict(self)
        d["steps"] = self.steps[since:]
        d["stepCount"] = len(self.steps)
        return d


RUN: TrainRun | None = None
_stop = threading.Event()


def runs_dir() -> Path:
    return models.DATA_DIR / "runs"


# --- tokenization -------------------------------------------------------------


def _encode(tok, prompt: str, response: str) -> tuple[list[int], list[int]]:
    """Token IDs for the whole conversation, and labels that only score the answer.

    The loss ignores the prompt (label -100): we teach the model how to answer, not how to ask.
    """
    def ids(messages, gen_prompt):
        out = tok.apply_chat_template(messages, add_generation_prompt=gen_prompt, tokenize=True, return_dict=True)
        return list(out["input_ids"])

    user = [{"role": "user", "content": prompt}]
    prompt_ids = ids(user, True)
    full = ids(user + [{"role": "assistant", "content": response}], False)
    n = len(prompt_ids) if full[: len(prompt_ids)] == prompt_ids else max(0, len(full) - len(tok(response)["input_ids"]) - 2)
    labels = [-100] * n + full[n:]
    return full[:MAX_LEN], labels[:MAX_LEN]


def _batch(tok, encoded: list[tuple[list[int], list[int]]], device: str):
    import torch

    pad = tok.pad_token_id if tok.pad_token_id is not None else tok.eos_token_id
    width = max(len(i) for i, _ in encoded)
    ids = torch.full((len(encoded), width), pad, dtype=torch.long)
    labels = torch.full((len(encoded), width), -100, dtype=torch.long)
    mask = torch.zeros((len(encoded), width), dtype=torch.long)
    for row, (i, l) in enumerate(encoded):
        ids[row, : len(i)] = torch.tensor(i)
        labels[row, : len(l)] = torch.tensor(l)
        mask[row, : len(i)] = 1
    return ids.to(device), mask.to(device), labels.to(device)


def _autocast(device: str):
    import torch

    if device == "cuda":
        return torch.autocast(device_type="cuda", dtype=torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16)
    return contextlib.nullcontext()


def _eval_loss(model, tok, encoded, device: str, adapter: bool = True) -> dict:
    """Average loss per answer token on held-out rows; perplexity = e^loss."""
    import torch

    total, count = 0.0, 0
    ctx = model.disable_adapter() if (not adapter and hasattr(model, "disable_adapter")) else contextlib.nullcontext()
    with ctx, torch.inference_mode(), _autocast(device):
        for i in range(0, len(encoded), 8):
            ids, mask, labels = _batch(tok, encoded[i : i + 8], device)
            logits = model(input_ids=ids, attention_mask=mask).logits.float()
            shift_logits, shift_labels = logits[:, :-1, :], labels[:, 1:]
            loss = torch.nn.functional.cross_entropy(shift_logits.reshape(-1, shift_logits.size(-1)), shift_labels.reshape(-1), ignore_index=-100, reduction="sum")
            total += float(loss)
            count += int((shift_labels != -100).sum())
    avg = total / max(1, count)
    return {"loss": round(avg, 4), "perplexity": round(math.exp(min(avg, 20)), 2)}


BULLET_LINE = re.compile(r"^\s*[-*•]\s+\S")


def is_three_bullets(text: str) -> bool:
    """The answer is exactly three bullet lines and nothing else (blank lines allowed)."""
    lines = [l for l in text.strip().splitlines() if l.strip()]
    return len(lines) == 3 and all(BULLET_LINE.match(l) for l in lines)


def _format_eval(test_rows: list[dict], n: int = 12) -> dict:
    """Objective check for the bullet datasets: how many test answers follow the format,
    with the adapter switched off (before) and on (after). Greedy decoding, so it's repeatable."""
    rows = test_rows[:n]
    out = {"n": len(rows), "before": 0, "after": 0, "examples": []}
    for i, r in enumerate(rows):
        texts = {}
        for adapter in (False, True):
            got = {"text": ""}
            gen.generate(r["prompt"], 0.0, 80, 0, lambda e, g=got: e["type"] == "done" and g.update(text=e["text"]), lambda: False, adapter)
            texts[adapter] = got["text"]
        out["before"] += is_three_bullets(texts[False])
        out["after"] += is_three_bullets(texts[True])
        if i < 3:
            out["examples"].append({"prompt": r["prompt"], "before": texts[False], "after": texts[True]})
    return out


def _sample(prompt: str) -> str:
    """The model's current answer to one fixed held-out prompt (greedy, so changes come from training only)."""
    out = {"text": ""}

    def on(e: dict) -> None:
        if e["type"] == "done":
            out["text"] = e["text"]

    gen.generate(prompt, 0.0, 48, 0, on, lambda: False)
    return out["text"]


# --- training -----------------------------------------------------------------


def start(cfg: TrainConfig) -> TrainRun:
    global RUN
    loaded = models.LOADED
    if loaded is None:
        raise RuntimeError("Load a model first.")
    if RUN and RUN.status in ("preparing", "running"):
        raise RuntimeError("A training run is already in progress.")
    load_dataset(cfg.datasetId)  # validate early
    if hosted.HOSTED:  # shorter runs on the shared online demo
        cfg.steps = min(cfg.steps, hosted.MAX_TRAIN_STEPS)
    _stop.clear()
    RUN = TrainRun(id=time.strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:4], modelId=loaded.id, config=cfg, device=loaded.device)
    threading.Thread(target=_train, args=(RUN,), daemon=True, name="train").start()
    return RUN


def stop() -> None:
    _stop.set()


def _train(run: TrainRun) -> None:
    try:
        _train_inner(run)
    except Exception as e:  # shown in the UI
        import traceback

        traceback.print_exc()
        run.status = "error"
        run.error = f"{type(e).__name__}: {e}"
    finally:
        run.finished = time.time()
        # Give back the memory PyTorch kept cached for gradients and optimizer state.
        import gc

        import torch

        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()


def _train_inner(run: TrainRun) -> None:
    import torch
    from peft import LoraConfig, PeftModel, get_peft_model

    cfg = run.config
    loaded = models.LOADED
    tok, device = loaded.tokenizer, loaded.device
    train_rows, test_rows = load_dataset(cfg.datasetId)
    rng = random.Random(0)

    with models.model_lock:
        run.phase = "tokenizing"
        train_enc = [_encode(tok, r["prompt"], r["response"]) for r in train_rows]
        test_enc = [_encode(tok, r["prompt"], r["response"]) for r in test_rows]
        run.trainRows = len(train_enc)
        run.samplePrompt = test_rows[0]["prompt"]
        run.sampleReference = test_rows[0]["response"]

        run.phase = "adapter"
        model = loaded.model
        if isinstance(model, PeftModel):
            model = model.unload()  # drop the previous run's adapter, keep the base weights
        lora = LoraConfig(r=cfg.rank, lora_alpha=cfg.rank * 2, lora_dropout=0.05, target_modules=TARGET_MODULES, task_type="CAUSAL_LM")
        model = get_peft_model(model, lora)
        loaded.model = model
        trainable, total = model.get_nb_trainable_parameters()
        run.trainableParams, run.totalParams = int(trainable), int(total)

        run.phase = "baseline"
        model.eval()
        base = _eval_loss(model, tok, test_enc, device)
        run.evals.append({"step": 0, **base})
        run.samples.append({"step": 0, "text": _sample(run.samplePrompt)})

        params = [p for p in model.parameters() if p.requires_grad]
        opt = torch.optim.AdamW(params, lr=cfg.learningRate, weight_decay=0.0)
        warmup = max(1, cfg.steps // 10)

        def lr_at(step: int) -> float:
            if step <= warmup:
                return cfg.learningRate * step / warmup
            return cfg.learningRate * 0.5 * (1 + math.cos(math.pi * (step - warmup) / max(1, cfg.steps - warmup)))

        eval_every = max(5, cfg.steps // 5)
        order: list[int] = []
        run.status, run.phase = "running", "training"
        model.train()
        if device == "cuda":
            torch.cuda.reset_peak_memory_stats()

        for step in range(1, cfg.steps + 1):
            if _stop.is_set():
                run.status = "stopped"
                break
            if len(order) < cfg.batchSize:
                order += rng.sample(range(len(train_enc)), len(train_enc))  # a new shuffled pass ("epoch")
            picks, order = order[: cfg.batchSize], order[cfg.batchSize :]
            ids, mask, labels = _batch(tok, [train_enc[i] for i in picks], device)

            for g in opt.param_groups:
                g["lr"] = lr_at(step)
            t0 = time.perf_counter()
            with _autocast(device):
                loss = model(input_ids=ids, attention_mask=mask, labels=labels).loss
            loss.backward()
            grad_norm = float(torch.nn.utils.clip_grad_norm_(params, 1.0))
            opt.step()
            opt.zero_grad(set_to_none=True)
            if device == "cuda":
                torch.cuda.synchronize()
            dt = time.perf_counter() - t0
            tokens = int(mask.sum())
            rec = {
                "step": step,
                "loss": round(float(loss), 4),
                "lr": lr_at(step),
                "ms": round(dt * 1000, 1),
                "tokensPerSec": round(tokens / dt, 1),
                "gradNorm": round(grad_norm, 3),
                "epoch": round(step * cfg.batchSize / len(train_enc), 2),
            }
            if device == "cuda":
                rec["vramPeakBytes"] = torch.cuda.max_memory_allocated()
            run.steps.append(rec)

            if step % eval_every == 0 or step == cfg.steps:
                model.eval()
                run.phase = "evaluating"
                run.evals.append({"step": step, **_eval_loss(model, tok, test_enc[:16], device)})
                run.samples.append({"step": step, "text": _sample(run.samplePrompt)})
                run.phase = "training"
                model.train()

        model.eval()
        run.phase = "final-eval"
        final = _eval_loss(model, tok, test_enc, device)
        run.evals.append({"step": len(run.steps), "final": True, **final})

        meta = json.loads((DATASETS_DIR / cfg.datasetId / "meta.json").read_text(encoding="utf-8"))
        if meta.get("check") == "three-bullets":
            run.phase = "format-check"
            run.formatEval = _format_eval(test_rows)

        run.phase = "saving"
        out = runs_dir() / run.id
        model.save_pretrained(str(out / "adapter"))
        run.adapterPath = str(out / "adapter")
        run.adapterBytes = sum(f.stat().st_size for f in (out / "adapter").rglob("*") if f.is_file())
        if run.status != "stopped":
            run.status = "done"
        run.phase = "done"
        (out / "run.json").write_text(json.dumps(run.to_dict(), indent=2), encoding="utf-8")


def state(since: int = 0) -> dict | None:
    return RUN.to_dict(since) if RUN else None
