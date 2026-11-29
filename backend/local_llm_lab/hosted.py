"""Settings for the public online demo (LLL_HOSTED=1), where one engine on a shared cloud CPU serves
every visitor. Off in the desktop app.

The demo keeps the same engine and agents, with limits that protect the shared machine and the
API budget: only the small models, shorter training runs, a cap on agent messages, and no way for a
visitor to change the server's API key or switch the guardrails off.
"""

from __future__ import annotations

import os
import threading
import time
from collections import deque

HOSTED = os.environ.get("LLL_HOSTED") == "1"

# Models the demo offers (the larger one is too slow on a shared CPU).
MODELS = [m.strip() for m in os.environ.get("LLL_HOSTED_MODELS", "smollm2-135m,qwen2.5-0.5b").split(",") if m.strip()]
MAX_TRAIN_STEPS = int(os.environ.get("LLL_HOSTED_MAX_STEPS", "50"))
AGENT_PER_VISITOR_HOUR = int(os.environ.get("LLL_HOSTED_AGENT_PER_HOUR", "20"))
AGENT_PER_DAY = int(os.environ.get("LLL_HOSTED_AGENT_PER_DAY", "500"))


class _Limiter:
    """Counts agent messages per visitor (last hour) and in total (last day)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._visitors: dict[str, deque[float]] = {}
        self._all: deque[float] = deque()

    def allow(self, visitor: str) -> str | None:
        """None if the message may go ahead, otherwise the reason it can't."""
        now = time.time()
        with self._lock:
            while self._all and now - self._all[0] > 86400:
                self._all.popleft()
            q = self._visitors.setdefault(visitor, deque())
            while q and now - q[0] > 3600:
                q.popleft()
            if len(self._all) >= AGENT_PER_DAY:
                return "The online demo has used up today's agent messages. Please try again tomorrow, or use the desktop app with your own key."
            if len(q) >= AGENT_PER_VISITOR_HOUR:
                return f"The online demo allows {AGENT_PER_VISITOR_HOUR} agent messages per hour for each visitor. Please try again later, or use the desktop app with your own key."
            q.append(now)
            self._all.append(now)
            if len(self._visitors) > 5000:  # forget the oldest visitors
                for k in list(self._visitors)[:1000]:
                    self._visitors.pop(k, None)
            return None


agent_limiter = _Limiter()


def visitor_id(headers, client_host: str | None) -> str:
    """The visitor's address: behind the hosting proxy it is the first X-Forwarded-For entry."""
    fwd = headers.get("x-forwarded-for") if headers else None
    return (fwd.split(",")[0].strip() if fwd else None) or client_host or "unknown"
