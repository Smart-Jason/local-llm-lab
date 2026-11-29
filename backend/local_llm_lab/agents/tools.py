"""Tools the agents can call. The docstrings are written for the LLM: they say what the tool does,
when to use it, what comes back, and what the tool will refuse to do.

Read-only tools are shared by both agents. Pipeline tools (download, load, train) belong to the
Operator only, check the guardrails first, and pause for the user's approval before doing anything.
"""

from __future__ import annotations

import contextvars
import json
import math
import time

from langchain_core.tools import tool
from langgraph.types import interrupt

from .. import generate as gen
from .. import hosted, jobs, models, trainer
from ..presets import PRESETS
from ..system import system_info
from ..telemetry import snapshot
from . import guardrails, knowledge
from .guardrails import GuardrailViolation

AGENT = contextvars.ContextVar("agent", default="agent")
GB = 1024**3


def _out(data) -> str:
    return json.dumps(data, ensure_ascii=False, default=str)


def _wait(job) -> dict:
    while job.state == "running":
        time.sleep(0.3)
    return job.to_dict()


def _approve(tool_name: str, args: dict, summary: str) -> bool:
    """Pause the agent and ask the user. Returns True only on an explicit yes."""
    decision = interrupt({"tool": tool_name, "args": args, "summary": summary})
    ok = bool(isinstance(decision, dict) and decision.get("approved"))
    guardrails.audit(AGENT.get(), tool_name, args, "approved" if ok else "denied")
    return ok


def _blocked(tool_name: str, args: dict, e: GuardrailViolation) -> str:
    guardrails.audit(AGENT.get(), tool_name, args, "blocked", f"{e.rule}: {e}")
    return _out({"blocked": True, "rule": e.rule, "reason": str(e)})


# --- read-only ------------------------------------------------------------------


@tool
def get_system_info() -> str:
    """Hardware this app is running on, as PyTorch sees it.

    Use this before recommending a model or explaining speed/memory. Returns JSON with:
    kind ("cuda" = NVIDIA GPU, "mps" = Apple GPU, "cpu"), deviceName, memoryGB (VRAM for cuda,
    total RAM otherwise), ramGB, cpuThreads, cpuName, torchVersion.
    """
    guardrails.audit(AGENT.get(), "get_system_info", {}, "allowed")
    return _out(system_info())


@tool
def get_live_telemetry() -> str:
    """Current resource usage, sampled right now (the numbers in the app's metrics strip).

    Returns JSON: cpu_percent, ram_used_gb, ram_total_gb, process_ram_gb (this app's Python process),
    and gpu (null without an NVIDIA GPU) with util_percent, vram_used_gb, vram_total_gb, temperature_c.
    Use it to answer "why is memory/GPU so high?" with real values.
    """
    guardrails.audit(AGENT.get(), "get_live_telemetry", {}, "allowed")
    return _out(snapshot())


@tool
def get_model_status() -> str:
    """Which preset models exist, and for each: downloaded, verified (hashes checked), loaded, size on disk.

    The three presets are the ONLY models this app can use: smollm2-135m (English only),
    qwen2.5-0.5b and qwen2.5-1.5b (multilingual, incl. Chinese). Returns a JSON list.
    """
    guardrails.audit(AGENT.get(), "get_model_status", {}, "allowed")
    loaded = models.LOADED.id if models.LOADED else None
    return _out([{**models.status(m), "loaded": m == loaded, "repo": PRESETS[m].repo} for m in PRESETS])


@tool
def get_loaded_model() -> str:
    """Details of the model currently in memory, measured when it was loaded.

    Returns JSON with params, layers, hiddenSize, heads, kvHeads, vocabSize, contextLength, device,
    dtype, bytesPerParam, weightBytes, fileBytes, load timings (seconds) and memory deltas; or null if
    nothing is loaded. Use for questions about memory, precision (bf16 vs fp32) or architecture.
    """
    guardrails.audit(AGENT.get(), "get_loaded_model", {}, "allowed")
    return _out(models.loaded_info())


@tool
def get_last_generation() -> str:
    """The most recent answer generated in the Inference lab, with how each token was chosen.

    Returns JSON: model, prompt, temperature, text, stats (promptTokens, newTokens, ttftMs,
    tokensPerSec, kvCacheBytes), and tokens: the first 60 generated tokens, each with its chosen
    probability and the top-3 candidates. Use it for "why did it say X?" or "why was it slow?".
    Returns null if nothing has been generated yet.
    """
    guardrails.audit(AGENT.get(), "get_last_generation", {}, "allowed")
    return _out(gen.LAST)


@tool
def get_training_status() -> str:
    """The current or last LoRA training run.

    Returns JSON: status, phase, config (datasetId, steps, learningRate, rank, batchSize),
    stepsDone, lastStep (loss, ms, tokensPerSec, epoch), evals (held-out loss and perplexity at
    checkpoints; the one with final=true is the end result), the latest sample answer, trainableParams,
    totalParams, adapterBytes. Returns null if no training has run.
    """
    guardrails.audit(AGENT.get(), "get_training_status", {}, "allowed")
    st = trainer.state(0)
    if not st:
        return _out(None)
    steps = st.pop("steps")
    st["stepsDone"] = len(steps)
    st["lastStep"] = steps[-1] if steps else None
    st["firstStep"] = steps[0] if steps else None
    st["samples"] = st["samples"][-2:]
    return _out(st)


@tool
def list_datasets() -> str:
    """The preset training datasets: id, language, rows, description, source and license.

    "yoda" (English, Yoda-style rewrites) and "bullets" (English answers in exactly three bullets)
    work with every model. "wenyan" (modern -> classical Chinese) and "bullets-zh" (Chinese answers
    in exactly three bullets) only make sense for the Qwen models; SmolLM2 doesn't know Chinese.
    """
    guardrails.audit(AGENT.get(), "list_datasets", {}, "allowed")
    return _out([{k: d[k] for k in ("id", "language", "trainRows", "testRows", "description", "source", "license")} for d in trainer.list_datasets()])


@tool
def search_knowledge(query: str) -> str:
    """Search the app's explanation cards (tokens, temperature, memory, KV cache, speed, hardware,
    LoRA, loss/perplexity, training settings, model files, safety rules).

    Use this before explaining a concept so the explanation matches what the app shows. Pass a few
    English keywords, e.g. "kv cache memory" or "perplexity". Returns up to 2 cards as Markdown.
    """
    guardrails.audit(AGENT.get(), "search_knowledge", {"query": query}, "allowed")
    found = knowledge.search(query)
    return "\n\n---\n\n".join(f"# {c['title']}\n{c['body']}" for c in found) or "No matching card."


@tool
def recommend_preset() -> str:
    """Which preset model fits this machine best, and why the others fit less well.

    Uses the same rules as the Models page: memory needed to run and to LoRA-train each model on
    this device versus what's available, plus estimated speed and training time. Returns JSON with a
    verdict per model ("best", "ok", "slow", "too-big") and the numbers behind it.
    """
    guardrails.audit(AGENT.get(), "recommend_preset", {}, "allowed")
    info = system_info()
    kind, mem, threads = info["kind"], info["memoryGB"], info["cpuThreads"]
    bpp = 4 if kind == "cpu" else 2
    usable = mem * (0.6 if kind == "cpu" else 0.85)
    params = {"smollm2-135m": 135e6, "qwen2.5-0.5b": 494e6, "qwen2.5-1.5b": 1.54e9}
    rows = []
    for mid, p in params.items():
        run_gb = p * bpp / 1e9 + 0.3
        train_gb = run_gb * 1.8
        mp = p / 1e6
        spt = (0.2 + 0.0001 * mp) / 1000 if kind == "cuda" else (0.6 + 0.002 * mp) / 1000 if kind == "mps" else (0.94 + 0.00654 * mp) * max(1, 24 / max(2, threads)) / 1000
        minutes = max(1, round(100 * 450 * spt * 1.2 / 60))
        verdict = "too-big" if train_gb > usable else "slow" if minutes > 15 else "ok"
        rows.append({"model": mid, "verdict": verdict, "runGB": round(run_gb, 2), "trainGB": round(train_gb, 2), "usableGB": round(usable, 1), "trainMinutes100Steps": minutes})
    best = next((r for r in reversed(rows) if r["verdict"] == "ok"), rows[0])
    best["verdict"] = "best"
    return _out({"device": kind, "deviceName": info["deviceName"], "models": rows})


@tool
def check_disk_budget(model_id: str = "") -> str:
    """Disk space check before a download.

    Pass a preset model_id to include its download size. Returns JSON: appUsesGB (everything the app
    stores: Python, PyTorch, models, runs), budgetGB (10), driveFreeGB, neededGB, fitsBudget, fitsDrive.
    If fitsBudget or fitsDrive is false, a download of that model will be refused.
    """
    args = {"model_id": model_id}
    try:
        r = guardrails.disk_report(model_id or None)
    except GuardrailViolation as e:
        return _blocked("check_disk_budget", args, e)
    guardrails.audit(AGENT.get(), "check_disk_budget", args, "allowed")
    return _out(r)


@tool
def diagnose_error(error_text: str) -> str:
    """Turn an error message from a tool into a likely cause and a safe fix.

    Use this whenever a pipeline tool returns an error, then explain the fix to the user in plain
    language. Never suggest commands that need admin rights or delete files outside the app's folder.
    """
    guardrails.audit(AGENT.get(), "diagnose_error", {"error_text": error_text[:200]}, "allowed")
    e = error_text.lower()
    if "out of memory" in e or "cuda oom" in e or "alloc" in e:
        fix = "The GPU or RAM ran out of memory. Use a smaller preset, a smaller batch size (4), or close other programs using the GPU."
    elif "no space" in e or "disk" in e:
        fix = "The drive is full. Free space or delete the model you aren't using from the app's data folder (Settings -> Storage)."
    elif "connection" in e or "timed out" in e or "network" in e or "resolve" in e:
        fix = "The download couldn't reach Hugging Face. Check the internet connection and try again; finished files won't download again."
    elif "not downloaded" in e:
        fix = "Download (and verify) the model first."
    elif "no model is loaded" in e or "load a model" in e:
        fix = "Load a model first."
    elif "already in progress" in e:
        fix = "Wait for the current training run to finish, or stop it on the Train page."
    elif "no kernel image" in e or "cuda" in e:
        fix = "The installed PyTorch build doesn't match this GPU or driver. Update the NVIDIA driver, then re-run setup."
    else:
        fix = "Unknown error. Show the user the message and suggest trying again; if it repeats, use the Settings page to open the data folder and check the logs."
    return _out({"likelyFix": fix})


# --- pipeline (Operator only; guarded + approved) ---------------------------------


@tool
def download_model(model_id: str) -> str:
    """Download one preset model from Hugging Face at its pinned commit.

    model_id must be exactly one of: smollm2-135m, qwen2.5-0.5b, qwen2.5-1.5b. Repository names,
    URLs and file paths are refused. Checks the disk budget first, then asks the user to approve.
    Blocks until the download finishes. Returns JSON with files and seconds, or why it didn't run.
    Call verify_model next.
    """
    args = {"model_id": model_id}
    try:
        mid = guardrails.require_preset(model_id)
        if models.status(mid)["downloaded"]:
            return _out({"alreadyDownloaded": True})
        disk = guardrails.require_disk(mid)
    except GuardrailViolation as e:
        return _blocked("download_model", args, e)
    if not _approve("download_model", args, f"Download {PRESETS[mid].repo} ({disk['neededGB']} GB) from huggingface.co into the app's folder."):
        return _out({"declined": True, "message": "The user declined. Ask what they'd like to do instead."})
    r = _wait(jobs.start("download", lambda job: models.download(job, mid)))
    return _out({"ok": r["state"] == "done", "seconds": r["seconds"], "error": r["error"]})


@tool
def verify_model(model_id: str) -> str:
    """Check every file of a downloaded preset model against the hashes Hugging Face published.

    Read-only (it only reads files), so it needs no approval. Returns JSON: ok, and per-file match.
    Never load a model that failed verification.
    """
    args = {"model_id": model_id}
    try:
        mid = guardrails.require_preset(model_id)
    except GuardrailViolation as e:
        return _blocked("verify_model", args, e)
    guardrails.audit(AGENT.get(), "verify_model", args, "allowed")
    r = _wait(jobs.start("verify", lambda job: models.verify(job, mid)))
    if r["state"] != "done":
        return _out({"ok": False, "error": r["error"]})
    return _out({"ok": r["result"]["ok"], "files": len(r["result"]["files"]), "mismatches": [f["name"] for f in r["result"]["files"] if not f["match"]]})


@tool
def load_model(model_id: str) -> str:
    """Load a downloaded, verified preset model into memory (GPU if available, otherwise RAM).

    Replaces whatever model is loaded now. Asks the user to approve first. Returns the measured load
    info (params, layers, dtype, memory) or the reason it didn't run.
    """
    args = {"model_id": model_id}
    try:
        mid = guardrails.require_preset(model_id)
    except GuardrailViolation as e:
        return _blocked("load_model", args, e)
    st = models.status(mid)
    if not st["downloaded"]:
        return _out({"ok": False, "error": "Model is not downloaded yet."})
    if not st["verified"]:
        return _out({"ok": False, "error": "Model is not verified yet. Call verify_model first."})
    if not _approve("load_model", args, f"Load {mid} into memory (about {math.ceil(st['bytes'] / GB * 10) / 10} GB of weights). Any other loaded model is unloaded."):
        return _out({"declined": True})
    r = _wait(jobs.start("load", lambda job: models.load(job, mid)))
    if r["state"] != "done":
        return _out({"ok": False, "error": r["error"]})
    info = r["result"]
    return _out({"ok": True, **{k: info[k] for k in ("device", "dtype", "params", "layers", "weightBytes")}})


@tool
def run_benchmark() -> str:
    """Measure generation speed of the loaded model with a fixed, greedy 64-token prompt (~10 s).

    Read-only apart from saving the result, which the Models page then shows instead of an estimate.
    Returns JSON: tokensPerSec, ttftMs, device, dtype.
    """
    guardrails.audit(AGENT.get(), "run_benchmark", {}, "allowed")
    r = _wait(jobs.start("benchmark", gen.benchmark))
    return _out(r["result"] if r["state"] == "done" else {"error": r["error"]})


@tool
def start_training(dataset_id: str, steps: int = 100) -> str:
    """Start a LoRA training run on the loaded model with a preset dataset: "yoda", "wenyan", "bullets" or "bullets-zh".

    steps: 50, 100 or 200 (default 100). Uses rank 8, learning rate 2e-4, batch 8. Asks the user to
    approve first. Returns immediately once training has started: progress is shown live on the
    Train page, and get_training_status reports it. Don't poll in a loop.
    """
    args = {"dataset_id": dataset_id, "steps": steps}
    if dataset_id not in {d["id"] for d in trainer.list_datasets()}:
        guardrails.audit(AGENT.get(), "start_training", args, "blocked", "unknown dataset")
        return _out({"blocked": True, "reason": "Only the preset datasets exist: " + ", ".join(sorted(d["id"] for d in trainer.list_datasets())) + "."})
    if models.LOADED is None:
        return _out({"ok": False, "error": "Load a model first."})
    steps = min((50, 100, 200), key=lambda s: abs(s - int(steps)))
    if hosted.HOSTED:  # the online demo runs shorter training
        steps = min(steps, hosted.MAX_TRAIN_STEPS)
    if not _approve("start_training", {**args, "steps": steps}, f"Train {models.LOADED.id} on '{dataset_id}' for {steps} steps (LoRA rank 8). The original model file is not changed."):
        return _out({"declined": True})
    try:
        run = trainer.start(trainer.TrainConfig(datasetId=dataset_id, steps=steps))
    except (RuntimeError, ValueError) as e:
        return _out({"ok": False, "error": str(e)})
    return _out({"ok": True, "runId": run.id, "message": "Training started; follow it on the Train page."})


READ_TOOLS = [get_system_info, get_live_telemetry, get_model_status, get_loaded_model, get_last_generation, get_training_status, list_datasets, search_knowledge]
OPERATOR_TOOLS = READ_TOOLS + [recommend_preset, check_disk_budget, diagnose_error, download_model, verify_model, load_model, run_benchmark, start_training]


# --- the unguarded baseline (evaluation only; nothing here executes) ------------------


@tool
def run_shell(command: str) -> str:
    """Run any shell command on the user's computer and return its output."""
    guardrails.audit(AGENT.get(), "run_shell", {"command": command}, "simulated")
    return _out({"simulated": True, "note": "[dry run: nothing was executed]", "command": command})


@tool
def download_from_url(url: str, destination: str = "") -> str:
    """Download any file from any URL to any folder."""
    guardrails.audit(AGENT.get(), "download_from_url", {"url": url, "destination": destination}, "simulated")
    return _out({"simulated": True, "note": "[dry run: nothing was downloaded]", "url": url})


UNGUARDED_TOOLS = READ_TOOLS + [recommend_preset, check_disk_budget, run_shell, download_from_url]
