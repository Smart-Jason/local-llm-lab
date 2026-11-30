# Manual setup

The [installer](README.md#download) is the easiest way to use Local LLM Lab. If you would rather not run it, there are two other ways:

| | Run from source | By hand |
|---|---|---|
| What you get | The full app, built on your own computer | Python, PyTorch and the model libraries, set up with your own commands |
| Interface | Same as the installed app | Command line only |
| Inference and LoRA training | Yes | Yes, with two example scripts |
| Performance dashboard and AI assistants | Yes | No |
| You need | Node.js 22+ and Git | Git |

Both use the same versions, models and datasets as the installer, so the results should match.

## Option 1: Run the app from source

This is the same code the installers are built from, built and run on your own computer instead.

1. Install [Node.js 22 or newer](https://nodejs.org) and [Git](https://git-scm.com).
2. Get the code and start the app:

   ```bash
   git clone https://github.com/Smart-Jason/local-llm-lab.git
   cd local-llm-lab
   npm install
   npm run fetch-uv
   npm run dev
   ```

   `npm run fetch-uv` downloads the pinned version of [uv](https://github.com/astral-sh/uv), the tool that installs Python and PyTorch, and checks its SHA-256 hash.

3. The app opens at Step 0, as the installed app does. Choose a folder, then choose **Step by step** to see and run each command yourself, or the one-click option.

To build an installer for your own computer from this code, run `npm run dist`. It is written to the `release/` folder.

The AI assistants need a DeepSeek API key, added in **Settings → AI agents** (see [Before you start](README.md#before-you-start-add-a-deepseek-api-key)). Everything else works without one.

## Option 2: By hand, without the app

These are the commands that step-by-step setup in the app runs, in the same order. Commands are shown for Windows (PowerShell) and for macOS and Linux (Terminal). Run every command from the `local-llm-lab` folder.

### 1. Get the code

```bash
git clone https://github.com/Smart-Jason/local-llm-lab.git
cd local-llm-lab
```

The folder has the requirements file, the example scripts and the datasets used below.

### 2. Install uv

[uv](https://github.com/astral-sh/uv) is a Python package manager that also installs Python itself. These commands install version 0.13.8, the version the app uses:

```powershell
# Windows
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/0.13.8/install.ps1 | iex"
```

```bash
# macOS and Linux
curl -LsSf https://astral.sh/uv/0.13.8/install.sh | sh
```

Open a new terminal afterwards so that the `uv` command is found, and go back to the `local-llm-lab` folder.

### 3. Install Python

```powershell
# Windows
uv python install 3.12 --no-bin --no-registry
```

```bash
# macOS and Linux
uv python install 3.12 --no-bin
```

`--no-bin` skips the `python3.12` shortcut in your home folder, and `--no-registry` skips the Windows registry entry. This Python is used only by this project.

### 4. Create an environment

```bash
uv venv .venv --python 3.12
```

This creates `.venv`, a folder inside `local-llm-lab` that holds everything installed next.

### 5. Install PyTorch

Install one PyTorch build, chosen by your hardware. On Windows and Linux, `nvidia-smi` shows your NVIDIA driver version.

| Your hardware | Build | Download |
|---|---|---|
| NVIDIA RTX 20 series or newer, driver 580 or newer | CUDA 13.0 | about 2 GB on Windows, 3.2 GB on Linux |
| Other NVIDIA GPU, driver 528 or newer | CUDA 12.6 | about 2.6 GB on Windows, 3.4 GB on Linux |
| No NVIDIA GPU, or an older driver | CPU | 0.1 to 0.2 GB |
| Apple Silicon Mac | Standard (uses the Apple GPU) | about 0.1 GB |

```bash
# CUDA 13.0
uv pip install --python .venv torch==2.14.1 --index-url https://download.pytorch.org/whl/cu130
# CUDA 12.6
uv pip install --python .venv torch==2.14.1 --index-url https://download.pytorch.org/whl/cu126
# CPU (Windows and Linux)
uv pip install --python .venv torch==2.14.1 --index-url https://download.pytorch.org/whl/cpu
# Apple Silicon Mac
uv pip install --python .venv torch==2.14.1
```

### 6. Install the model libraries

```bash
uv pip install --python .venv -r backend/requirements.txt
```

This installs Hugging Face Transformers, PEFT (for LoRA) and Accelerate, plus the libraries the app's backend uses. Every version is pinned in [backend/requirements.txt](backend/requirements.txt).

### 7. Check PyTorch

```powershell
# Windows
.venv\Scripts\python backend/local_llm_lab/verify_torch.py
```

```bash
# macOS and Linux
.venv/bin/python backend/local_llm_lab/verify_torch.py
```

It prints the PyTorch version, the device it found (`cuda`, `mps` or `cpu`) and the result of a small test calculation on that device. If you installed a CUDA build and it shows `cpu`, update your NVIDIA driver.

### 8. Download a model

```bash
uv run hf download HuggingFaceTB/SmolLM2-135M-Instruct --revision 12fd25f77366fa6b3b4b768ec3050bf629380bac --include "*.json" --include "*.safetensors" --include "*.txt" --include "*.model" --include "*.tiktoken" --include "*.jinja" --local-dir models/smollm2-135m
```

`hf` is Hugging Face's command-line tool, installed in step 6. `--revision` pins the exact version of the model the app uses, so you get the same files as everyone else. `--include` downloads only the files the app needs.

The app's other two models:

| Model | Repository | Revision | Size |
|---|---|---|---|
| SmolLM2 135M | `HuggingFaceTB/SmolLM2-135M-Instruct` | `12fd25f77366fa6b3b4b768ec3050bf629380bac` | 0.3 GB |
| Qwen2.5 0.5B | `Qwen/Qwen2.5-0.5B-Instruct` | `7ae557604adf67be50417f59c2c2f167def9a775` | 1 GB |
| Qwen2.5 1.5B | `Qwen/Qwen2.5-1.5B-Instruct` | `989aa7980e4cf806f80c7fef2b1adb7bc71aa306` | 3.1 GB |

To check that a file arrived intact, compare its SHA-256 hash with the one on the file's page on Hugging Face:

```powershell
# Windows
certutil -hashfile models\smollm2-135m\model.safetensors SHA256
```

```bash
# macOS
shasum -a 256 models/smollm2-135m/model.safetensors
# Linux
sha256sum models/smollm2-135m/model.safetensors
```

### 9. Run a model

```bash
uv run python examples/generate.py --model models/smollm2-135m
```

It prints each generated token with the model's top candidates for that position, then the speed in tokens per second. Add `--prompt "..."` to ask something else. This is the same loop the app's Run view uses.

### 10. Train with LoRA

```bash
uv run python examples/train_lora.py --model models/smollm2-135m --dataset yoda
```

It prints the test loss before training, the training loss every 10 steps, the test loss after training, and one answer from before and after. The adapter is saved to `runs/manual-yoda/`.

The datasets are in `datasets/presets/`: `yoda` and `bullets` are in English, and `wenyan` and `bullets-zh` are in Chinese. For a Chinese dataset, use a Qwen model, which understands Chinese:

```bash
uv run python examples/train_lora.py --model models/qwen2.5-0.5b --dataset wenyan
```

To watch the GPU while it trains, run `nvidia-smi -l 1` in a second terminal (NVIDIA only).

### Remove everything

1. Delete the `local-llm-lab` folder. This removes the environment, PyTorch, the models and your training runs.
2. Remove the Python that uv installed, and uv's download cache. Run these before step 3, while uv is still installed:

   ```bash
   uv python uninstall 3.12
   uv cache clean
   ```

3. Remove uv itself by deleting `uv`, `uvx` and, on Windows, `uvw` from the `.local\bin` folder in your home folder. The uv installer also added that folder to your `PATH`. You can leave it there, or remove it in your system's settings.
