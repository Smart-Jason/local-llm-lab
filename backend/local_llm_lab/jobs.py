"""Long tasks (download, verify, load, benchmark) run in a background thread; the UI polls their state."""

from __future__ import annotations

import threading
import time
import traceback
import uuid
from dataclasses import dataclass, field
from typing import Any, Callable


@dataclass
class Job:
    id: str
    kind: str
    state: str = "running"  # running | done | error
    done: float = 0.0
    total: float = 0.0
    detail: str = ""  # short machine-readable phase, e.g. "hashing model.safetensors"
    result: Any = None
    error: str | None = None
    started: float = field(default_factory=time.time)
    finished: float | None = None

    def progress(self, done: float, total: float | None = None, detail: str | None = None) -> None:
        self.done = done
        if total is not None:
            self.total = total
        if detail is not None:
            self.detail = detail

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "kind": self.kind,
            "state": self.state,
            "done": self.done,
            "total": self.total,
            "detail": self.detail,
            "result": self.result,
            "error": self.error,
            "seconds": round((self.finished or time.time()) - self.started, 2),
        }


_jobs: dict[str, Job] = {}
_lock = threading.Lock()


def start(kind: str, fn: Callable[[Job], Any]) -> Job:
    job = Job(id=uuid.uuid4().hex[:12], kind=kind)

    def run() -> None:
        try:
            job.result = fn(job)
            job.state = "done"
        except Exception as e:  # reported to the UI, which shows a friendly message plus details
            job.error = f"{type(e).__name__}: {e}"
            job.state = "error"
            traceback.print_exc()
        finally:
            job.finished = time.time()

    with _lock:
        _jobs[job.id] = job
    threading.Thread(target=run, daemon=True, name=f"job-{kind}").start()
    return job


def get(job_id: str) -> Job | None:
    return _jobs.get(job_id)
