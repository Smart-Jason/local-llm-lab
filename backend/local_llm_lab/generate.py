"""Token-by-token generation, written out by hand so every step can be shown.

Instead of calling model.generate(), we run the loop ourselves:
  1. Run the whole prompt through the model once ("prefill") and keep the attention cache.
  2. Turn the last position's logits into probabilities (softmax, scaled by temperature).
  3. Record the top candidates, pick one token, feed only that token back in.
  4. Repeat until the model emits its end-of-turn token or we hit the limit.
"""

from __future__ import annotations

import contextlib
import json
import time
from pathlib import Path
from typing import Callable

from . import models

TOP_K = 10

# The most recent answer, kept so the Tutor agent can talk about it ("why did it pick that word?").
LAST: dict | None = None


def _cache_bytes(cache) -> int:
    """Size of the key/value attention cache: it grows by a fixed amount per token."""
    total = 0
    for layer in getattr(cache, "layers", []) or []:
        for name in ("keys", "values"):
            t = getattr(layer, name, None)
            if t is not None and hasattr(t, "numel"):
                total += t.numel() * t.element_size()
    return total


def _piece(tokenizer, token_id: int) -> str:
    return tokenizer.decode([token_id], skip_special_tokens=False)


def generate(
    prompt: str,
    temperature: float,
    max_new_tokens: int,
    seed: int | None,
    emit: Callable[[dict], None],
    should_stop: Callable[[], bool],
    adapter: bool = True,
) -> dict:
    import torch

    loaded = models.LOADED
    if loaded is None:
        raise RuntimeError("No model is loaded.")
    tok, model, device = loaded.tokenizer, loaded.model, loaded.device

    # adapter=False runs the original model even when a LoRA adapter is attached ("before" in comparisons).
    no_adapter = (not adapter) and hasattr(model, "disable_adapter")
    with models.model_lock, torch.inference_mode(), (model.disable_adapter() if no_adapter else contextlib.nullcontext()):
        if seed is not None:
            torch.manual_seed(seed)
        enc = tok.apply_chat_template([{"role": "user", "content": prompt}], add_generation_prompt=True, return_tensors="pt", return_dict=True)
        input_ids = enc["input_ids"].to(device)
        prompt_ids = input_ids[0].tolist()
        emit({"type": "start", "promptTokens": [_piece(tok, i) for i in prompt_ids], "promptTokenCount": len(prompt_ids)})

        # Tokens that mean "end of my turn" (a model can have several).
        gen_eos = getattr(model.generation_config, "eos_token_id", None)
        stop_ids = {tok.eos_token_id, *(gen_eos if isinstance(gen_eos, list) else [gen_eos])}
        stop_ids.discard(None)

        def sync() -> None:
            if device == "cuda":
                torch.cuda.synchronize()

        t_start = time.perf_counter()
        out = model(input_ids=input_ids, use_cache=True)
        past = out.past_key_values
        logits = out.logits[0, -1, :].float()

        trace: list[dict] = []
        new_ids: list[int] = []
        text_so_far = ""
        ttft = None
        step_times: list[float] = []
        t_prev = t_start
        for i in range(max_new_tokens):
            if should_stop():
                break
            probs = torch.softmax(logits / temperature, dim=-1) if temperature > 0 else torch.softmax(logits, dim=-1)
            top_p, top_i = torch.topk(probs, TOP_K)
            top_logits = logits[top_i]
            if temperature > 0:
                next_id = int(torch.multinomial(probs, 1).item())
            else:
                next_id = int(top_i[0].item())  # greedy: always the most likely token
            sync()
            now = time.perf_counter()
            if ttft is None:
                ttft = now - t_start
            else:
                step_times.append(now - t_prev)
            t_prev = now

            new_ids.append(next_id)
            # Decode the whole answer so far and take the new part; a single token may be half a character.
            text = tok.decode(new_ids, skip_special_tokens=True)
            piece, text_so_far = text[len(text_so_far) :], text
            emit(
                {
                    "type": "token",
                    "index": i,
                    "id": next_id,
                    "text": piece,
                    "raw": _piece(tok, next_id),
                    "prob": float(probs[next_id].item()),
                    "special": next_id in stop_ids,
                    "top": [{"id": int(j), "text": _piece(tok, int(j)), "prob": float(p), "logit": float(l)} for p, j, l in zip(top_p.tolist(), top_i.tolist(), top_logits.tolist())],
                    "ms": round((step_times[-1] if step_times else ttft) * 1000, 1),
                }
            )
            if len(trace) < 60:
                trace.append({"i": i, "text": piece, "prob": round(float(probs[next_id].item()), 4), "top": [(_piece(tok, int(j)), round(float(p), 4)) for p, j in zip(top_p.tolist()[:3], top_i.tolist()[:3])]})
            if next_id in stop_ids:
                break
            out = model(input_ids=torch.tensor([[next_id]], device=device), past_key_values=past, use_cache=True)
            past = out.past_key_values
            logits = out.logits[0, -1, :].float()

        sync()
        total = time.perf_counter() - t_start
        decode_time = sum(step_times)
        stats = {
            "promptTokens": len(prompt_ids),
            "newTokens": len(new_ids),
            "ttftMs": round((ttft or total) * 1000, 1),
            "tokensPerSec": round(len(step_times) / decode_time, 1) if decode_time > 0 else None,
            "totalMs": round(total * 1000, 1),
            "kvCacheBytes": _cache_bytes(past),
        }
        if device == "cuda":
            stats["vramPeakBytes"] = torch.cuda.max_memory_allocated()
        global LAST
        LAST = {"model": loaded.id, "prompt": prompt, "temperature": temperature, "adapter": adapter, "text": text_so_far, "stats": stats, "tokens": trace}
        emit({"type": "done", "stats": stats, "text": text_so_far})
        return stats


BENCH_PROMPT = "Explain what a CPU does in three short sentences."


def _bench_file() -> Path:
    return models.DATA_DIR / "benchmarks.json"


def benchmarks() -> dict:
    try:
        return json.loads(_bench_file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def benchmark(job) -> dict:
    """A short, fixed, greedy run so speeds are comparable between models and machines."""
    loaded = models.LOADED
    if loaded is None:
        raise RuntimeError("No model is loaded.")
    job.progress(0, 64, "running")
    count = {"n": 0}

    def on(e: dict) -> None:
        if e["type"] == "token":
            count["n"] += 1
            job.progress(count["n"])

    generate(BENCH_PROMPT, 0.0, 64, 0, on, lambda: False)  # warm-up: first run includes one-time setup
    count["n"] = 0
    stats = generate(BENCH_PROMPT, 0.0, 64, 0, on, lambda: False)
    result = {"tokensPerSec": stats["tokensPerSec"], "ttftMs": stats["ttftMs"], "device": loaded.device, "dtype": loaded.dtype, "at": time.time()}
    data = benchmarks()
    data[loaded.id] = result
    _bench_file().parent.mkdir(parents=True, exist_ok=True)
    _bench_file().write_text(json.dumps(data, indent=2), encoding="utf-8")
    return result
