---
title: How the parts fit together, and installing them by hand
keywords: architecture, components, stack, layers, install, setup, manual, by hand, step 0, uv, python, venv, environment, pytorch, cuda, pip, libraries, transformers, peft, hf, download, command, terminal, console, engine, fastapi
---

# How the parts fit together

From the bottom up, each layer runs on the one below it:

1. **Hardware**: CPU, RAM and GPU. The model's weights must fit in the device's memory.
2. **Python runtime** (3.12), installed by **uv**, a fast installer for Python and packages.
3. **Environment** (`.venv`): a private folder of packages for the lab, so nothing else on the computer changes.
4. **PyTorch**: tensors, matrix math and gradients. The build must match the hardware: CUDA for NVIDIA (version ends in `+cu130` or `+cu126`), Metal on Apple Silicon, or CPU.
5. **Libraries**: `transformers` reads `config.json`, builds the network, loads `model.safetensors` and runs the tokenizer; `peft` adds LoRA for training.
6. **Data**: model files from Hugging Face (pinned to one commit), the preset datasets (JSONL), and LoRA adapters saved by training.
7. **Local engine**: a FastAPI program on 127.0.0.1 that does the work: download, verify, load, generate, train, measure.
8. **The app window** talks to the engine over HTTP. The two agents use the DeepSeek API in the cloud and act only through fixed tools.

The **Architecture** page shows these layers with the versions and folders on this computer, and can number the path a request takes (generate, train, download, ask an agent).

# Installing by hand (Step 0, step by step)

| Step | Command | What it does |
|---|---|---|
| 1 | the official uv installer from astral.sh | puts `uv` in the user's folder; no administrator rights |
| 2 | `uv python install 3.12` | downloads Python into uv's own folder |
| 3 | `uv venv .venv --python 3.12` | creates the isolated environment |
| 4 | `uv pip install --python .venv torch==2.14.1 --index-url https://download.pytorch.org/whl/<build>` | the index URL picks the build for the hardware |
| 5 | `uv pip install --python .venv -r requirements.txt` | transformers, peft, fastapi and the rest |
| 6 | `.venv\Scripts\python verify_torch.py` (or `.venv/bin/python`) | loads PyTorch, finds the device, does one calculation |

After each step the app checks the result itself (for example, that `import torch` works and sees the GPU). A common mistake in step 4 is leaving out `--index-url`, which can give a CPU-only build; the fix is to run it again with `--reinstall`.

# Doing later steps by hand

- **Download**: `hf download <repo> --revision <commit> --include "*.json" --include "*.safetensors" --include "*.txt" --local-dir models/<id>`. `--revision` makes everyone's files identical; `--local-dir` puts them where the lab looks.
- **Verify one file**: `certutil -hashfile <file> SHA256` on Windows, `shasum -a 256 <file>` on macOS, `sha256sum <file>` on Linux, compared with the published hash.
- **Generate / train outside the app**: `python examples/generate.py --model models/<id> ...` and `python examples/train_lora.py --model models/<id> --dataset <id> ...`. Each is a separate process, so it loads its own copy of the model from the same folder (the engine's copy in memory can't be shared across processes). Before a script starts, the app checks free memory: if both copies fit it keeps its own loaded, otherwise it unloads it and the Run or Train view asks the user to load it again afterwards. While the app is training, generating or loading, the console refuses to start a script.

The console in the app refuses anything else (other commands, administrator rights, other sources, paths outside the install folder) and says why.
