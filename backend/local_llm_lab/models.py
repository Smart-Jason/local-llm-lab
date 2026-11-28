"""Model manager: download, verify, load and unload the preset models.

Each model lives in plain files under <data>/models/<id>/ (config.json, tokenizer.json,
model.safetensors, ...) so users can open the folder and see what a "model" actually is.
"""

from __future__ import annotations

import fnmatch
import gc
import hashlib
import json
import os
import threading
import time
from dataclasses import dataclass
from pathlib import Path

import psutil

from .jobs import Job
from .presets import ALLOW_PATTERNS, PRESETS

DATA_DIR = Path(os.environ.get("LLL_DATA_DIR", Path.cwd() / ".lab-data")).resolve()
MODELS_DIR = DATA_DIR / "models"
MANIFEST = ".lab-manifest.json"
GB = 1024**3

# Only one model in memory at a time, and only one thing using it at a time.
model_lock = threading.RLock()


@dataclass
class Loaded:
    id: str
    model: object
    tokenizer: object
    device: str
    dtype: str
    info: dict


LOADED: Loaded | None = None


def model_dir(model_id: str) -> Path:
    return MODELS_DIR / model_id


def _free_bytes(path: Path) -> int:
    path.mkdir(parents=True, exist_ok=True)
    return psutil.disk_usage(str(path)).free


def _manifest(model_id: str) -> dict | None:
    try:
        return json.loads((model_dir(model_id) / MANIFEST).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def status(model_id: str) -> dict:
    """Is the model on disk and complete?"""
    m = _manifest(model_id)
    d = model_dir(model_id)
    if not m:
        return {"id": model_id, "downloaded": False, "bytes": 0, "verified": False}
    complete = all((d / f["name"]).is_file() and (d / f["name"]).stat().st_size == f["size"] for f in m["files"])
    return {
        "id": model_id,
        "downloaded": complete,
        "bytes": sum(f["size"] for f in m["files"]),
        "verified": bool(m.get("verified")) and complete,
        "path": str(d),
    }


def _remote_files(model_id: str) -> list[dict]:
    """File list with sizes and hashes, from the Hugging Face API, at the pinned commit."""
    from huggingface_hub import HfApi

    p = PRESETS[model_id]
    info = HfApi().model_info(p.repo, revision=p.revision, files_metadata=True)
    files = []
    for s in info.siblings or []:
        if not any(fnmatch.fnmatch(s.rfilename, pat) for pat in ALLOW_PATTERNS):
            continue
        lfs = getattr(s, "lfs", None)
        files.append(
            {
                "name": s.rfilename,
                "size": int(s.size or 0),
                # Large files are stored with their SHA-256; small ones with a git blob SHA-1.
                "sha256": (lfs.get("sha256") if isinstance(lfs, dict) else getattr(lfs, "sha256", None)) if lfs else None,
                "gitSha1": getattr(s, "blob_id", None),
            }
        )
    return files


def download(job: Job, model_id: str) -> dict:
    from huggingface_hub import snapshot_download

    p = PRESETS[model_id]
    job.progress(0, None, "listing files")
    files = _remote_files(model_id)
    total = sum(f["size"] for f in files)
    job.progress(0, total, "downloading")

    d = model_dir(model_id)
    start_free = _free_bytes(d)
    done = threading.Event()

    def monitor() -> None:
        # Bytes written to this drive since we started: a cheap, library-independent progress signal.
        while not done.wait(0.5):
            job.progress(min(total * 0.99, max(0, start_free - _free_bytes(d))))

    threading.Thread(target=monitor, daemon=True).start()
    t0 = time.time()
    try:
        snapshot_download(p.repo, revision=p.revision, local_dir=str(d), allow_patterns=ALLOW_PATTERNS)
    finally:
        done.set()
    seconds = time.time() - t0
    (d / MANIFEST).write_text(json.dumps({"repo": p.repo, "revision": p.revision, "files": files, "verified": False}, indent=2), encoding="utf-8")
    job.progress(total, total, "done")
    return {"files": files, "totalBytes": total, "seconds": round(seconds, 1), "path": str(d)}


def register(model_id: str) -> dict:
    """Adopt files the user downloaded themselves (for example with `hf download ... --local-dir`).

    Checks that every file published at the pinned commit is on disk with the right size, then writes
    the same manifest an in-app download writes, so the Verify step can hash them. Nothing is trusted
    yet: verification still compares every file with the published hashes.
    """
    p = PRESETS[model_id]
    d = model_dir(model_id)
    files = _remote_files(model_id)
    missing, wrong_size = [], []
    for f in files:
        path = d / f["name"]
        if not path.is_file():
            missing.append(f["name"])
        elif path.stat().st_size != f["size"]:
            wrong_size.append(f["name"])
    complete = not missing and not wrong_size
    if complete:
        (d / MANIFEST).write_text(json.dumps({"repo": p.repo, "revision": p.revision, "files": files, "verified": False}, indent=2), encoding="utf-8")
    return {
        "complete": complete,
        "missing": missing,
        "wrongSize": wrong_size,
        "files": files,
        "totalBytes": sum(f["size"] for f in files),
        "path": str(d),
    }


def verify(job: Job, model_id: str) -> dict:
    """Recompute every file's hash and compare with what Hugging Face published for this commit."""
    m = _manifest(model_id)
    if not m:
        raise RuntimeError("Model is not downloaded yet.")
    d = model_dir(model_id)
    total = sum(f["size"] for f in m["files"])
    done_bytes = 0
    results = []
    for f in m["files"]:
        path = d / f["name"]
        job.progress(done_bytes, total, f["name"])
        if f.get("sha256"):
            h, algo, expected = hashlib.sha256(), "sha256", f["sha256"]
        else:
            # git's blob hash: sha1("blob <size>\0" + content)
            h, algo, expected = hashlib.sha1(f"blob {f['size']}\0".encode()), "git-sha1", f.get("gitSha1")
        with open(path, "rb") as fh:
            while chunk := fh.read(8 * 1024 * 1024):
                h.update(chunk)
                done_bytes += len(chunk)
                job.progress(done_bytes)
        actual = h.hexdigest()
        results.append({"name": f["name"], "size": f["size"], "algo": algo, "expected": expected, "actual": actual, "match": expected is None or actual == expected})
    ok = all(r["match"] for r in results)
    m["verified"] = ok
    (d / MANIFEST).write_text(json.dumps(m, indent=2), encoding="utf-8")
    return {"ok": ok, "files": results}


def _pick_device() -> tuple[str, "object", str]:
    import torch

    if torch.cuda.is_available():
        dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
        return "cuda", dtype, str(dtype).replace("torch.", "")
    if getattr(torch.backends, "mps", None) is not None and torch.backends.mps.is_available():
        return "mps", torch.float16, "float16"
    # Most laptop CPUs are fastest (and most accurate) in float32.
    return "cpu", torch.float32, "float32"


def unload() -> None:
    global LOADED
    with model_lock:
        if LOADED is None:
            return
        LOADED = None
        gc.collect()
        import torch

        if torch.cuda.is_available():
            torch.cuda.empty_cache()


def _free_bytes(device: str) -> int:
    """Memory a new process could still use on this device right now."""
    if device == "cuda":
        import torch

        return int(torch.cuda.mem_get_info()[0])
    # CPU, and Apple Silicon (whose GPU shares the system memory).
    return int(psutil.virtual_memory().available)


def script_need_bytes(params: int, device: str, kind: str) -> int:
    """Rough memory an example script needs: its own copy of the weights plus working room.
    examples/generate.py loads float16 on a GPU (float32 on CPU); examples/train_lora.py loads
    float32 and also keeps activations for the backward pass."""
    if kind == "train":
        return int(params * 4 * 1.5 + 1.0 * GB)
    per_param = 4 if device == "cpu" else 2
    return int(params * per_param * 1.2 + 0.5 * GB)


def release_for_script(kind: str) -> dict:
    """Before an example script loads its own copy of the model, make room for it.

    The script is a separate process, so it can't use the copy this engine holds. If both would
    not fit, the engine's copy is unloaded. Refuses (busy) while the engine is using the model."""
    global LOADED
    if LOADED is None:
        return {"action": "none"}
    if not model_lock.acquire(timeout=1.0):
        return {"action": "busy"}
    try:
        if LOADED is None:
            return {"action": "none"}
        loaded = LOADED
        params = int(loaded.info.get("params") or 0)
        need = script_need_bytes(params, loaded.device, kind)
        free = _free_bytes(loaded.device)
        out = {"model": loaded.id, "device": loaded.device, "needBytes": need, "freeBytes": free}
        if free >= need:
            return {"action": "kept", **out}
        freed = int(loaded.info.get("weightBytes") or 0)
        unload()
        return {"action": "freed", **out, "freedBytes": freed, "freeBytes": _free_bytes(loaded.device)}
    finally:
        model_lock.release()


def load(job: Job, model_id: str) -> dict:
    global LOADED
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    if not status(model_id)["downloaded"]:
        raise RuntimeError("Model is not downloaded yet.")
    with model_lock:
        unload()
        device, dtype, dtype_name = _pick_device()
        proc = psutil.Process()
        ram_before = proc.memory_info().rss
        if device == "cuda":
            torch.cuda.reset_peak_memory_stats()
            vram_before = torch.cuda.memory_allocated()

        job.progress(0, 3, "tokenizer")
        t0 = time.perf_counter()
        tokenizer = AutoTokenizer.from_pretrained(str(model_dir(model_id)))
        t_tok = time.perf_counter() - t0

        job.progress(1, 3, "weights")
        t1 = time.perf_counter()
        model = AutoModelForCausalLM.from_pretrained(str(model_dir(model_id)), dtype=dtype)
        t_read = time.perf_counter() - t1

        job.progress(2, 3, "device")
        t2 = time.perf_counter()
        model.to(device)
        model.eval()
        if device == "cuda":
            torch.cuda.synchronize()
        t_move = time.perf_counter() - t2

        params = sum(p.numel() for p in model.parameters())
        weight_bytes = sum(p.numel() * p.element_size() for p in model.parameters())
        cfg = model.config
        info = {
            "id": model_id,
            "device": device,
            "dtype": dtype_name,
            "bytesPerParam": weight_bytes / max(1, params),
            "params": params,
            "weightBytes": weight_bytes,
            "fileBytes": status(model_id)["bytes"],
            "layers": getattr(cfg, "num_hidden_layers", None),
            "hiddenSize": getattr(cfg, "hidden_size", None),
            "heads": getattr(cfg, "num_attention_heads", None),
            "kvHeads": getattr(cfg, "num_key_value_heads", None),
            "vocabSize": getattr(cfg, "vocab_size", None),
            "contextLength": getattr(cfg, "max_position_embeddings", None),
            "seconds": {"tokenizer": round(t_tok, 2), "readWeights": round(t_read, 2), "toDevice": round(t_move, 2)},
            "ramDeltaBytes": proc.memory_info().rss - ram_before,
        }
        if device == "cuda":
            info["vramAllocatedBytes"] = torch.cuda.memory_allocated() - vram_before
            info["vramReservedBytes"] = torch.cuda.memory_reserved()
            info["vramTotalBytes"] = torch.cuda.get_device_properties(0).total_memory
        LOADED = Loaded(model_id, model, tokenizer, device, dtype_name, info)
        job.progress(3, 3, "done")
        return info


def loaded_info() -> dict | None:
    return LOADED.info if LOADED else None
