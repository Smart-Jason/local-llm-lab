"""The cloud LLM behind the agents. The API key comes from the app's Settings (passed in by Electron),
from POST /api/agent/key at runtime, or from the repo's .env file during development."""

from __future__ import annotations

import os
from pathlib import Path

BASE_URL = "https://api.deepseek.com"
_runtime_key: str | None = None


def _dotenv() -> dict[str, str]:
    path = Path(__file__).resolve().parents[3] / ".env"
    out: dict[str, str] = {}
    try:
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                out[k.strip()] = v.strip().strip('"').strip("'")
    except OSError:
        pass
    return out


def set_key(key: str | None) -> None:
    global _runtime_key
    _runtime_key = (key or "").strip() or None


def api_key() -> str | None:
    return _runtime_key or os.environ.get("DEEPSEEK_API_KEY") or _dotenv().get("DEEPSEEK_API_KEY") or None


def model_name() -> str:
    return os.environ.get("DEEPSEEK_MODEL") or _dotenv().get("DEEPSEEK_MODEL") or "deepseek-flash"


def chat_model(temperature: float = 0.3):
    """DeepSeek through its OpenAI-compatible API, with thinking mode off (faster tool calling)."""
    from langchain_openai import ChatOpenAI

    key = api_key()
    if not key:
        raise RuntimeError("no_key")
    return ChatOpenAI(
        model=model_name(),
        base_url=BASE_URL,
        api_key=key,
        temperature=temperature,
        timeout=60,
        max_retries=2,
        extra_body={"thinking": {"type": "disabled"}},
    )
