"""Preset models. Keep in sync with shared/presets.ts (the UI's copy of this list)."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class ModelPreset:
    id: str
    repo: str
    revision: str  # pinned commit: every user downloads exactly the same files


PRESETS: dict[str, ModelPreset] = {
    p.id: p
    for p in [
        ModelPreset("smollm2-135m", "HuggingFaceTB/SmolLM2-135M-Instruct", "12fd25f77366fa6b3b4b768ec3050bf629380bac"),
        ModelPreset("qwen2.5-0.5b", "Qwen/Qwen2.5-0.5B-Instruct", "7ae557604adf67be50417f59c2c2f167def9a775"),
        ModelPreset("qwen2.5-1.5b", "Qwen/Qwen2.5-1.5B-Instruct", "989aa7980e4cf806f80c7fef2b1adb7bc71aa306"),
    ]
}

# The online demo offers only the small models (see hosted.py).
if os.environ.get("LLL_HOSTED") == "1":
    _keep = [m.strip() for m in os.environ.get("LLL_HOSTED_MODELS", "smollm2-135m,qwen2.5-0.5b").split(",") if m.strip()]
    PRESETS = {k: v for k, v in PRESETS.items() if k in _keep}

# Only the files needed to run the model. Skips duplicate weight formats (e.g. .bin, .gguf, ONNX).
ALLOW_PATTERNS = ["*.json", "*.safetensors", "*.txt", "*.model", "*.tiktoken", "*.jinja"]
