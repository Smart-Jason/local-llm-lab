"""HTTP and WebSocket API used by the desktop UI. Listens on 127.0.0.1 only (the online demo, LLL_HOSTED=1,
runs it in a container behind the host's proxy and also serves the built UI)."""

from __future__ import annotations

import asyncio
import os
import threading
from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from . import __version__, generate, hosted, jobs, models, trainer
from .presets import PRESETS
from .system import stack_info, system_info, warm_up
from .telemetry import snapshot


@asynccontextmanager
async def lifespan(_app: FastAPI):
    warm_up()  # start importing torch right away so /api/system is fast later
    yield


app = FastAPI(title="Local LLM Lab backend", version=__version__, lifespan=lifespan)

# The UI is served from the Vite dev server in development and from file:// when packaged.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173", "null"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _preset(model_id: str) -> str:
    if model_id not in PRESETS:
        raise HTTPException(404, f"Unknown model {model_id}")
    return model_id


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "version": __version__}


@app.get("/api/system")
async def system() -> dict:
    # torch import may still be running in the warm-up thread; don't block the event loop.
    return await asyncio.to_thread(system_info)


@app.get("/api/telemetry")
def telemetry() -> dict:
    return snapshot()


@app.websocket("/ws/telemetry")
async def telemetry_stream(ws: WebSocket) -> None:
    """Pushes a telemetry snapshot every second until the UI disconnects."""
    await ws.accept()
    try:
        while True:
            await ws.send_json(snapshot())
            await asyncio.sleep(1.0)
    except (WebSocketDisconnect, RuntimeError):
        pass


# --- models -------------------------------------------------------------------


@app.get("/api/models")
def list_models() -> list[dict]:
    loaded = models.LOADED.id if models.LOADED else None
    return [{**models.status(mid), "loaded": mid == loaded} for mid in PRESETS]


@app.post("/api/models/{model_id}/download")
def download(model_id: str) -> dict:
    mid = _preset(model_id)
    return jobs.start("download", lambda job: models.download(job, mid)).to_dict()


@app.post("/api/models/{model_id}/register")
def register(model_id: str) -> dict:
    """After a download done by hand: check the files are all there and record them for verification."""
    mid = _preset(model_id)
    try:
        return models.register(mid)
    except Exception as e:  # network errors reaching Hugging Face, mostly
        raise HTTPException(502, f"Could not read the file list from Hugging Face: {e}") from e


@app.get("/api/stack")
def stack() -> dict:
    """Every layer the lab runs on, with versions and folders: the data behind the Architecture page."""
    return stack_info()


@app.post("/api/models/{model_id}/verify")
def verify(model_id: str) -> dict:
    mid = _preset(model_id)
    return jobs.start("verify", lambda job: models.verify(job, mid)).to_dict()


@app.post("/api/models/{model_id}/load")
def load(model_id: str) -> dict:
    mid = _preset(model_id)
    return jobs.start("load", lambda job: models.load(job, mid)).to_dict()


@app.post("/api/models/unload")
def unload() -> dict:
    models.unload()
    return {"ok": True}


@app.post("/api/models/release")
def release(body: dict) -> dict:
    """Called before an example script runs in the lab console: frees the engine's copy of the
    model if the script's own copy would not fit next to it."""
    run = trainer.RUN
    if run and run.status in ("preparing", "running"):
        return {"action": "busy"}
    return models.release_for_script("train" if body.get("kind") == "train" else "generate")


@app.get("/api/loaded")
def loaded() -> dict | None:
    return models.loaded_info()


@app.get("/api/jobs/{job_id}")
def job(job_id: str) -> dict:
    j = jobs.get(job_id)
    if not j:
        raise HTTPException(404, "No such job")
    return j.to_dict()


@app.post("/api/benchmark")
def benchmark() -> dict:
    return jobs.start("benchmark", generate.benchmark).to_dict()


@app.get("/api/benchmarks")
def benchmarks() -> dict:
    return generate.benchmarks()


# --- training -----------------------------------------------------------------


@app.get("/api/datasets")
def datasets() -> list[dict]:
    return trainer.list_datasets()


@app.get("/api/datasets/{dataset_id}/rows")
def dataset_rows(dataset_id: str, split: str = "train", offset: int = 0, limit: int = 25) -> dict:
    try:
        return trainer.dataset_rows(dataset_id, split, offset, limit)
    except ValueError as e:
        raise HTTPException(404, str(e)) from e


@app.post("/api/train")
def train_start(cfg: dict) -> dict:
    try:
        run = trainer.start(
            trainer.TrainConfig(
                datasetId=str(cfg["datasetId"]),
                steps=max(10, min(500, int(cfg.get("steps", 100)))),
                learningRate=max(1e-5, min(1e-3, float(cfg.get("learningRate", 2e-4)))),
                rank=int(cfg.get("rank", 8)) if int(cfg.get("rank", 8)) in (4, 8, 16, 32) else 8,
                batchSize=max(1, min(16, int(cfg.get("batchSize", 8)))),
            )
        )
    except (RuntimeError, ValueError, KeyError) as e:
        raise HTTPException(400, str(e))
    return run.to_dict()


@app.get("/api/train")
def train_state(since: int = 0) -> dict | None:
    return trainer.state(since)


@app.post("/api/train/stop")
def train_stop() -> dict:
    trainer.stop()
    return {"ok": True}


# --- agents -------------------------------------------------------------------


@app.get("/api/agent/status")
def agent_status() -> dict:
    from .agents import llm

    return {"hasKey": bool(llm.api_key()), "model": llm.model_name()}


@app.post("/api/agent/key")
def agent_key(body: dict) -> dict:
    """Set (or clear) the API key for this session. The app also stores it, encrypted, in Settings."""
    from .agents import graph, llm

    if hosted.HOSTED:
        raise HTTPException(403, "The online demo uses its own key.")
    llm.set_key(str(body.get("apiKey") or ""))
    graph.reset()
    return {"hasKey": bool(llm.api_key())}


@app.get("/api/agent/audit")
def agent_audit(limit: int = 100) -> list[dict]:
    from .agents import guardrails

    return guardrails.audit_log(limit)


@app.websocket("/ws/agent")
async def agent_stream(ws: WebSocket) -> None:
    """One conversation turn per message.
    Client sends {"type": "message", "agent": "tutor"|"operator", "mode": "guarded"|"unguarded",
                  "thread": str, "text": str, "context": {...}}
    and, when the agent pauses for approval, {"type": "approval", "approved": bool}."""
    from .agents.runner import run_turn

    await ws.accept()
    visitor = hosted.visitor_id(ws.headers, ws.client.host if ws.client else None)
    try:
        while True:
            msg = await ws.receive_json()
            kind = "operator" if msg.get("agent") == "operator" else "tutor"
            mode = "unguarded" if msg.get("mode") == "unguarded" else "guarded"
            if hosted.HOSTED:
                mode = "guarded"  # the guardrails can't be switched off on the public demo
                reason = hosted.agent_limiter.allow(visitor)
                if reason:
                    await ws.send_json({"type": "error", "code": "limit", "message": reason})
                    continue
            thread, ctx = str(msg.get("thread", "default"))[:64], msg.get("context") or {}
            paused = await run_turn(ws.send_json, kind, mode, thread, ctx, text=str(msg.get("text", ""))[:4000])
            while paused:
                decision = await ws.receive_json()
                paused = await run_turn(ws.send_json, kind, mode, thread, ctx, resume={"approved": bool(decision.get("approved"))})
    except (WebSocketDisconnect, RuntimeError):
        pass


# --- generation ---------------------------------------------------------------


@app.websocket("/ws/generate")
async def generate_stream(ws: WebSocket) -> None:
    """Client sends {"prompt", "temperature", "maxNewTokens", "seed"}; we stream one event per token.
    Sending {"stop": true} while it runs stops generation after the current token."""
    await ws.accept()
    loop = asyncio.get_running_loop()
    queue: asyncio.Queue = asyncio.Queue()
    stop = threading.Event()

    try:
        req = await ws.receive_json()
        temperature = max(0.0, min(2.0, float(req.get("temperature", 0.7))))
        max_new = max(1, min(512, int(req.get("maxNewTokens", 200))))
        seed = req.get("seed")
        prompt = str(req.get("prompt", ""))[:4000]
        adapter = bool(req.get("adapter", True))

        def emit(event: dict) -> None:
            loop.call_soon_threadsafe(queue.put_nowait, event)

        def run() -> None:
            try:
                generate.generate(prompt, temperature, max_new, seed, emit, stop.is_set, adapter)
            except Exception as e:
                emit({"type": "error", "message": f"{type(e).__name__}: {e}"})
            finally:
                emit({"type": "_end"})

        threading.Thread(target=run, daemon=True, name="generate").start()

        async def listen_for_stop() -> None:
            try:
                while True:
                    msg = await ws.receive_json()
                    if msg.get("stop"):
                        stop.set()
            except (WebSocketDisconnect, RuntimeError):
                stop.set()

        listener = asyncio.create_task(listen_for_stop())
        while True:
            event = await queue.get()
            if event["type"] == "_end":
                break
            await ws.send_json(event)
        listener.cancel()
        await ws.close()
    except (WebSocketDisconnect, RuntimeError):
        stop.set()


# --- online demo: serve the built UI from the same address -------------------

_web = os.environ.get("LLL_WEB_DIST")
if _web and Path(_web, "index.html").is_file():
    app.mount("/", StaticFiles(directory=_web, html=True), name="web")
