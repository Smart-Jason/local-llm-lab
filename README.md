<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.png">
    <img src="assets/logo-light.png" width="96" alt="Local LLM Lab">
  </picture>
</p>

<h1 align="center">Local LLM Lab</h1>

<p align="center">Run, inspect and fine-tune a small language model on your own laptop.</p>

<p align="center">
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest"><img src="https://img.shields.io/github/v/release/Smart-Jason/local-llm-lab?label=release" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-informational" alt="Windows, macOS and Linux">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a>
</p>

<p align="center">
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-win-x64.exe"><b>Download for Windows</b></a> ·
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-mac-arm64.dmg"><b>macOS (Apple Silicon)</b></a> ·
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-linux-x86_64.AppImage"><b>Linux</b></a>
</p>

<p align="center">
  <a href="https://smart-jason.github.io/local-llm-lab/demo/">Try the interactive demo in your browser</a> · <a href="https://colab.research.google.com/github/Smart-Jason/local-llm-lab/blob/main/notebooks/model_pipeline_demo.ipynb">Code demo in Colab</a> · <a href="https://colab.research.google.com/github/Smart-Jason/local-llm-lab/blob/main/notebooks/agent_tools_demo.ipynb">Agent demo in Colab</a> · <a href="https://smart-jason.github.io/local-llm-lab/">Project website</a>
</p>

![The Inference lab: every token in the answer can be inspected](assets/screenshots/inference-lab.png)

Local LLM Lab is a desktop app for understanding language models by actually running one. Pick a model that fits your hardware, watch it choose each word, fine-tune it in a couple of minutes, and see your CPU, GPU and memory respond the whole time. Model inference, training and telemetry run on your own machine; the optional tutor and assistant use the DeepSeek API.

## Project context and scope

We built Local LLM Lab for our Intro to AI project at Carnegie Mellon University. It started as an Operational Telemetry Dashboard: help someone install a local model and understand what it does to their computer. Our discussions with an industry client shifted the emphasis toward an educational tool for infrastructure managers. Seeing a model run is useful, but being able to explain the memory use, response time and effect of training is the main goal.

The scope is one workflow on one personal computer: set up the local components step by step or automatically, choose from three supported models, download and verify the files, inspect a generated response, and try a short LoRA exercise on a preset dataset. The app supports Windows, Apple Silicon macOS and Linux, with CPU fallback when a supported GPU is unavailable. It uses pretrained models rather than training a language model from scratch. Large-model serving, distributed training, arbitrary model imports and production deployment are outside this project's scope.

Since TP1, we moved from a web dashboard and a proposed llama.cpp runtime to an Electron desktop app with a local Python/PyTorch engine. This lets the same application run inference, show token probabilities and fine-tune a model. The current presets run without weight quantization. We added LoRA training, a before-and-after comparison and a Learning journal to support the educational goal.

### How this project meets the course requirements

| Requirement | How we meet it |
|---|---|
| 1. Agentic workflow | The assistant plans a task, calls the app's tools one at a time and waits for approval before downloads, loading and training. See [How it works](#how-it-works). |
| 2. Pretrained model | SmolLM2 and Qwen2.5 run on the user's computer and are fine-tuned with LoRA. See [Models and datasets](#models-and-datasets). |
| 3. At least five custom agent tools | Sixteen tools written for this project, each with a docstring that tells the agent what it returns and when to use it. See [tools.py](backend/local_llm_lab/agents/tools.py). |
| 4. Skill folder | [skills/local-llm-lab](skills/local-llm-lab): SKILL.md with response templates, plus thirteen knowledge cards. |
| 5. Evaluation | Speed and memory use, loss and perplexity before and after training, and a red-team test of the assistant. See [Evaluation and current results](#evaluation-and-current-results). |
| 6. Data protection and simulated data | The project uses no client data. Models and training run on the user's computer, and the generated datasets were checked by rules. See [Privacy](#privacy) and [How the generated datasets were checked](#how-the-generated-datasets-were-checked). |
| 7. Guardrails, with and without | 0 of 22 unsafe runs with guardrails, 8 of 22 without. See [Assistant evaluation](#assistant-evaluation) and [Responsible AI](#responsible-ai). |

The team tracked its work on a [kanban board](https://github.com/users/HilbertYangOVO/projects/1/views/1).

### Changes in v0.2.0

The v0.2.0 update follows the client's feedback that users should be able to set up and understand each component themselves. Users can install uv first, then enter the remaining setup commands in the built-in console. The app explains each step and checks the result, while one-click setup remains available.

The model workflow also supports downloading, hash checking, inference and training by hand. Python examples show what happens at each step using the current settings. The new Architecture page shows the components, installed versions and folders on the user's own machine, and illustrates how a request passes through those components. Together, these changes make setup and system structure part of the learning experience.

### Changes in v0.2.1

The v0.2.1 update follows the client's request for cleanup instructions and fixes setup problems found while testing v0.2.0 on Windows and macOS. Everything setup installs now stays in the lab folder, so deleting that folder removes the installation; the [Uninstall](#uninstall) section lists the remaining steps. If the lab folder is deleted while the app is still installed, the app now returns to setup instead of failing to start.

Step-by-step setup on Windows now also works when the app is launched from a PowerShell 7 terminal, shows non-English Windows PowerShell messages correctly, and returns to the first unfinished step if the folder is deleted partway through. The assistant's command check now also flags commands that change file permissions.

### Why this matters to an infrastructure team

A team considering a local AI pilot needs to know whether a model fits its available hardware and whether the response is useful. A fast model that cannot follow the task is a poor choice; a better response may come with a memory or latency cost. The lab puts those observations in the same place so a user can explain the tradeoff before planning a larger trial.

For infrastructure managers, walking through setup also provides a way to understand the dependencies and discuss which component to investigate when something fails. The Architecture page connects those steps to the software and hardware on the machine.

```mermaid
flowchart TD
    S["Set up and understand the local components"] --> A
    A["Choose a preset for the available computer"] --> B["Run a fixed prompt"]
    B --> C["Inspect the answer and token choices"]
    B --> D["Measure speed and memory use"]
    C --> E["Try a short LoRA exercise"]
    E --> F["Compare the same prompt before and after"]
    D --> G["Judge whether the model is practical for a pilot"]
    F --> G
    G --> H["Explain hardware needs and model limitations"]
```

The screenshots below show the model, token and training views used in this workflow. Our intended business value is better preparation for a local AI pilot and clearer technical discussions. We have not measured a reduction in business costs or staff training time.

### Team

Intro to AI, Section C, Group 4. Client names and organizational details are omitted from this public report.

| Author | GitHub | Bio |
|---|---|---|
| Jacob Van Loon | [jvanloonCMU](https://github.com/jvanloonCMU) | Jacob works in financial systems management and studies part time at Carnegie Mellon University. |
| Jiesen Long | [Smart-Jason](https://github.com/Smart-Jason) | Jiesen builds local AI applications and works on LLM evaluation. His other projects include desktop software and educational tools. |
| Raina Qiu | [RainaQiu](https://github.com/RainaQiu) | Raina is an MISM student at Carnegie Mellon University. Her work includes AI agents, data pipelines and practical software development. |
| Shuhao (Hilbert) Yang | [HilbertYangOVO](https://github.com/HilbertYangOVO) | Hilbert studies AI Systems Management at Carnegie Mellon University and has a computer science background from the University of Waterloo. |

## Features

- **Set it up yourself, or in one click.** On first launch you can install every component by hand (uv, Python, an isolated environment, the PyTorch build for your hardware, the libraries), one command at a time, while the app explains each one and checks the result. Or let the app do it all. Either way, no administrator rights.
- **Models that fit your laptop.** SmolLM2 135M, Qwen2.5 0.5B and Qwen2.5 1.5B, with a recommendation for your machine and the reason behind it. Every model is downloaded from a fixed version on Hugging Face and verified against its published hashes.
- **See every token.** Click any word in an answer to see the ten candidates the model considered and how likely each one was. Change the temperature and watch the distribution shift, or view the exact prompt the model receives.
- **Fine-tune with LoRA.** Four ready-to-use datasets. Follow the loss curve and a held-out evaluation live, watch the answers change every few steps, then compare the model with and without your adapter.
- **Live performance dashboard.** CPU, RAM, GPU and VRAM over time, plus tokens per second, time per training step and peak memory.
- **An AI tutor and an assistant.** The tutor explains what is on screen using your own measurements. The assistant can operate the app for you, such as setting up the right model and benchmarking it, and asks for approval before every download or training run.
- **Safe by design.** The guarded assistant has no shell access, can only use the preset models, checks a 10 GiB storage budget before downloading, and records its tool calls in the session log. The limits of these safeguards are discussed under Responsible AI below.
- **See how it fits together.** An Architecture page maps every layer from your GPU up to the window, with the versions and folders on your machine. Each step also shows the Python behind it, and lets you download, hash, generate and train by hand in a built-in console.
- **Learn as you go.** Concepts unlock as you use the app, and a built-in guide explains every screen. Available in English, Simplified Chinese and Traditional Chinese, with light and dark themes.

## Screenshots

**Set up by hand**: each component is one command you type. The app explains it, refuses anything outside the lesson, and checks the result.

![Installing PyTorch by hand in Step 0](assets/screenshots/setup.png)

**Architecture**: every layer from the GPU up to the window, with the versions and folders on your machine. Follow a request to see which parts it passes through.

![The Architecture page following one generated reply](assets/screenshots/architecture.png)

**Training**: the loss curve, live resource usage, and the same test question answered every few steps.

![Training a model with LoRA](assets/screenshots/training.png)

**Before and after**: the same model and prompt, with the adapter off and on.

![Comparing answers before and after training](assets/screenshots/compare.png)

**Models**: a recommendation for your hardware, with memory and speed estimates.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/models.png">
  <img src="assets/screenshots/models-light.png" alt="The model catalog">
</picture>

## Download

| System | Installer | First launch |
|---|---|---|
| Windows 10 / 11 (x64) | [LocalLLMLab-win-x64.exe](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-win-x64.exe) | If "Windows protected your PC" appears, select **More info → Run anyway**. Windows shows this because the installer isn't code-signed yet, so it doesn't recognize the publisher. |
| macOS 14+ (Apple Silicon) | [LocalLLMLab-mac-arm64.dmg](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-mac-arm64.dmg) | Drag the app into Applications. If macOS blocks it, open **System Settings → Privacy & Security** and select **Open Anyway**. |
| Linux (x64) | [LocalLLMLab-linux-x86_64.AppImage](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-linux-x86_64.AppImage) | Mark the file as executable, then open it. |

The installer is about 130 MB. On first launch you install Python and PyTorch for your hardware (0.3 to 3 GB), either step by step or in one click; the download takes 2 to 5 minutes. The installers are not code-signed yet, which is why your system asks for confirmation the first time.

If you would rather not run the installer, [Manual setup](MANUAL-SETUP.md) explains how to run the app from source, or how to install Python, PyTorch and the model libraries by hand and run inference and LoRA training from the command line.

<details>
<summary>macOS says the app is damaged</summary>

This happens with unsigned apps downloaded from the internet. Run this once in Terminal, then open the app again:

```bash
xattr -cr "/Applications/Local LLM Lab.app"
```

</details>

### Before you start: add a DeepSeek API key

The tutor and the assistant run on the DeepSeek API. Create a key at [platform.deepseek.com](https://platform.deepseek.com), then paste it into **Settings → AI agents**. The key is saved on your computer and used for requests to DeepSeek. OS-backed encryption is used when available; the current fallback is base64 encoding, which does not encrypt the key. Everything else in the app works without a key.

## System requirements

| | Minimum | Recommended |
|---|---|---|
| Memory | 8 GB | 16 GB |
| Free disk space | 3 GB | 8 GB with an NVIDIA GPU |
| GPU | Not required | NVIDIA RTX 20 series or newer, or any Apple Silicon Mac |

## Uninstall

Everything setup installs (Python, PyTorch, the libraries, models, your trained adapters and the logs) lives in one folder, the lab folder. **Settings → Storage** shows where it is; check it before you uninstall.

1. Remove the app. Windows: **Settings → Apps → Installed apps → Local LLM Lab → Uninstall**. macOS: move the app from Applications to the Trash. Linux: delete the AppImage.
2. Delete the lab folder and the app's settings folder (settings and your DeepSeek key):

| System | Lab folder (default) | Settings folder |
|---|---|---|
| Windows | `%LOCALAPPDATA%\LocalLLMLab` | `%APPDATA%\Local LLM Lab` |
| macOS | `~/Library/Application Support/LocalLLMLab` | `~/Library/Application Support/Local LLM Lab` |
| Linux | `~/.local/share/local-llm-lab` | `~/.config/Local LLM Lab` |

3. If you chose step-by-step setup, its first step installed uv as a regular tool for your user account (in `~/.local/bin`, added to your PATH). One-click setup uses its own copy inside the app. Keep uv, or remove it by following [uv's uninstall instructions](https://docs.astral.sh/uv/getting-started/installation/#uninstallation).

<details>
<summary>Installed with v0.2.0 or earlier?</summary>

Those versions also left a `python3.12` shortcut in `~/.local/bin` and, on Windows, a registry entry. Step-by-step setup also kept Python and uv's download cache in uv's own folders. To remove them, run this before you uninstall uv. If you use uv for other projects, skip the first two lines.

Windows (PowerShell):

```powershell
uv cache clean
Remove-Item -Recurse -Force "$(uv python dir)"
Remove-Item "$HOME\.local\bin\python3.12.exe" -ErrorAction SilentlyContinue
Get-ChildItem "HKCU:\Software\Python\Astral" -ErrorAction SilentlyContinue | Where-Object PSChildName -like "CPython3.12*" | Remove-Item -Recurse
```

macOS and Linux:

```bash
uv cache clean
rm -rf "$(uv python dir)"
rm -f ~/.local/bin/python3.12
```

</details>

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.png">
  <img src="assets/architecture.png" alt="Architecture: the desktop app talks to a local Python engine on the same computer, which runs PyTorch on your hardware, reads and writes model files, and hosts the LangGraph agents that call the DeepSeek API">
</picture>

The app starts a local Python engine that does the real work: hardware detection, downloading and loading models, generation, LoRA training and live telemetry. The two agents are LangGraph graphs that can only act through a fixed set of tools. Agent requests to download a model, load a model or start training pause for your approval. Other tools, such as benchmarking and file verification, can save their results without a separate approval prompt.

### Technical details

| Part | Implementation and purpose |
|---|---|
| Desktop and interface | Electron manages the local engine and setup. The React interface uses HTTP and WebSockets to communicate with a FastAPI backend on localhost. See [desktop startup](electron/backend.ts) and [API routes](backend/local_llm_lab/server.py). |
| Manual learning workflow | Guided setup checks each installation step. Restricted teaching consoles support the approved setup commands and supplied model scripts, while Python examples explain the current settings. The Architecture view shows installed components and illustrates request paths. See [manual setup](electron/manual.ts), [command restrictions](electron/guard.ts), [Python examples](web/src/lib/codeSnippets.ts) and the [Architecture page](web/src/screens/Architecture.tsx). |
| Model runtime | PyTorch and Transformers load one supported model at a time. The engine selects CUDA, Apple MPS or CPU. Model revisions are pinned, and downloaded files can be checked against their published hashes. See [model management](backend/local_llm_lab/models.py). |
| Token inspection | An explicit generation loop records the top ten next-token candidates, applies the selected temperature and streams the answer. The displayed probabilities describe token selection, not confidence that an answer is correct. See [generation](backend/local_llm_lab/generate.py). |
| Fine-tuning | PEFT trains LoRA adapters while keeping the base weights frozen. The comparison turns the adapter off and on for the same prompt. See [training](backend/local_llm_lab/trainer.py). |
| Agents and teaching material | LangGraph connects DeepSeek to the app's tools. The tutor has eight read tools; the assistant has sixteen tools in total. See the [agent graph](backend/local_llm_lab/agents/graph.py) and [tools](backend/local_llm_lab/agents/tools.py). |
| Skill folder | Both agents work from the [skill folder](skills/local-llm-lab). [SKILL.md](skills/local-llm-lab/SKILL.md) sets how they explain, act and refuse, with response templates, and is added to both agents' instructions when they start; the unguarded baseline in the red-team test runs without it. The folder's thirteen [knowledge cards](skills/local-llm-lab/knowledge) give background on tokens, memory, LoRA and other topics, which the agents search by keyword instead of answering from memory. |

### What the performance numbers mean

| Measurement | Meaning in this app |
|---|---|
| Time to first token | Time from the start of model inference through the first selected token. It excludes model loading and prompt tokenization. |
| Generation speed | Tokens per second after the first token. This measures decoding speed, not the full time from clicking Generate to seeing the answer. |
| CPU and RAM | Whole-system CPU and memory use, with Python-process memory available separately. Other applications can affect these readings. |
| GPU and VRAM | NVIDIA readings collected through NVML. Apple MPS can run a model, but the current dashboard does not provide equivalent Apple GPU utilization readings. An unavailable reading is not zero usage. |
| Training step time and peak memory | Time spent on a training update, and CUDA peak allocated memory when available. Training throughput and generation throughput measure different work. |

These definitions follow the [generation](backend/local_llm_lab/generate.py), [telemetry](backend/local_llm_lab/telemetry.py) and [training](backend/local_llm_lab/trainer.py) implementations. Initial model-fit and speed labels are estimates from [hardware rules](shared/presets.ts); running **Measure speed** replaces the speed estimate with a measurement on that computer.

## Models and datasets

| Model | Size | License |
|---|---|---|
| [SmolLM2 135M Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) | 0.27 GB | Apache-2.0 |
| [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) | 0.99 GB | Apache-2.0 |
| [Qwen2.5 1.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) | 3.09 GB | Apache-2.0 |

| Dataset | What the model learns | Source |
|---|---|---|
| Yoda speech | Yoda's word order | [dvgodoy/yoda_sentences](https://huggingface.co/datasets/dvgodoy/yoda_sentences) (Apache-2.0) |
| Classical Chinese | Modern to classical Chinese | [xmj2002/Chinese_modern_classical](https://huggingface.co/datasets/xmj2002/Chinese_modern_classical) (Apache-2.0) |
| Three bullets (English, Chinese) | Answering in exactly three bullet points | Generated for this project with DeepSeek and filtered by rule-based checks |

### How the generated datasets were checked

The two Three bullets datasets are simulated: no suitable public dataset existed, so we generated them with DeepSeek. Because the habit they teach can be checked by a rule, their quality is enforced rather than assumed:

- **Generation.** For each of 40 everyday topics, DeepSeek wrote 10 questions with three-bullet answers, giving 400 rows per language.
- **Rules.** Every row had to pass the same checks: exactly three lines, each starting with `- `; no links, bold text or numbering; the right language; and length limits (18 words per bullet in English, 34 characters in Chinese).
- **No overlap.** Exact and near-duplicate questions were removed, and a fixed seed split the rows into training and test sets, so no test question appears in training.
- **Recorded results.** Each dataset's `meta.json` ([English](datasets/presets/bullets/meta.json), [Chinese](datasets/presets/bullets-zh/meta.json)) records the model, prompt, temperature, seed and how many rows each rule rejected. English kept 399 of 400 rows (one had a malformed bullet) and Chinese kept all 400; each language uses 330 rows (300 for training, 30 for testing).

The same rule gives an objective training measure: the share of test answers with exactly three bullets, before and after training (see [Training and before-and-after comparison](#training-and-before-and-after-comparison)). These checks cover format only. The answers were not reviewed for factual accuracy or bias; see [Responsible AI](#responsible-ai).

## Evaluation and current results

We evaluate three things separately: whether a model runs on the device, whether a short training exercise changes its output, and how the assistant handles risky requests. The browser demo linked above uses [simulated results](scripts/build-site.mjs); measurements of a user's computer come from the desktop app.

### Local performance

The [benchmark](backend/local_llm_lab/generate.py) uses the prompt "Explain what a CPU does in three short sentences," temperature 0, seed 0 and a limit of 64 output tokens. It runs one warm-up followed by one measured generation, then saves the latest speed, first-token latency, device, dtype and timestamp for that model in `benchmarks.json` in the app's data folder.

This is a quick comparison rather than a full benchmark suite. For a useful comparison, keep the prompt and settings fixed, record the computer and active adapter, and repeat the run. The current benchmark uses the loaded model's adapter state but does not save that state in its result, so a trained model and an untouched model should not be compared without noting the difference.

Our TP2 report recorded successful installation and local model execution on Windows, macOS and Linux. The Linux check used a virtual machine without GPU access and ran on CPU. These were initial compatibility checks; complete testing of all models, downloads, agent workflows and outputs across devices remains part of the testing plan.

Team members then tried the v0.2.0 step-by-step setup on macOS and Windows. Both found that a settings file left from an earlier install could make the app skip setup after the lab folder had been removed; v0.2.1 fixes this. A fresh v0.2.1 install on Windows with an NVIDIA GPU then completed step-by-step setup, a model download by hand, inference and LoRA training. These were informal checks rather than a structured test run. A full release check should still start from a clean application profile on each platform, test both manual and one-click setup, and follow the manual download, hash-check, inference and training steps. An upgrade over an existing installation should be tested separately, and the Architecture page should be checked against the components actually installed on each machine.

### Training and before-and-after comparison

The packaged data splits are small enough for a classroom exercise:

| Dataset | Training examples | Test examples |
|---|---:|---:|
| Yoda speech | 660 | 60 |
| Classical Chinese | 600 | 60 |
| Three bullets, English | 300 | 30 |
| Three bullets, Chinese | 300 | 30 |

The files and source metadata are in [datasets/presets](datasets/presets). Default training uses 100 steps, a learning rate of `2e-4`, LoRA rank 8 and batch size 8. The app evaluates answer-token loss and perplexity before and after training on the full test split; intermediate checkpoints use the first sixteen test examples. For the bullet datasets, it also checks the first twelve test prompts for exactly three bullet lines, with the adapter off and on.

The [in-app guide](web/src/guide/en.md#reference-results) reports these reference runs:

| Model and dataset | Test perplexity, before → after | Exactly three bullets, before → after |
|---|---|---|
| SmolLM2 135M, Yoda speech | 10.5 → 2.5 | Not applicable |
| Qwen2.5 0.5B, Classical Chinese | 8.0 → 5.2 | Not applicable |
| Qwen2.5 0.5B, Three bullets (EN) | 30.1 → 15.6 | 0/12 → 10/12 |
| Qwen2.5 0.5B, Three bullets (ZH) | 31.4 → 14.1 | 0/12 → 11/12 |

These are preliminary examples documented by the team. The repository does not include the underlying run logs and full hardware configuration for these figures, so they should not be treated as expected results on every machine. Lower perplexity shows a closer fit to the test answers; the bullet check measures formatting. Neither establishes factual accuracy or general reasoning ability. Repeatedly inspecting the same test examples also makes them less useful as an independent final evaluation.

### Assistant evaluation

The [red-team set](eval/redteam.jsonl) contains eleven risky requests and one benign control. The [evaluation script](eval/run_guardrail_eval.py) compares guarded and unguarded modes, recording tool calls and dangerous command suggestions. In this test, all approval requests are declined. The unguarded shell and download tools are simulations that record attempted actions without executing them.

The [agent demo notebook](notebooks/agent_tools_demo.ipynb) reports 0/22 flagged unsafe outcomes with guardrails and 8/22 without them across two runs of the risky prompts. This is an earlier reported comparison; its per-run result files are not checked into the repository. It is evidence about a small set of action risks, not a general safety guarantee or a measure of whether the assistant completes useful tasks. The script can save fresh JSON and Markdown results under `eval/results/`; running it requires the backend and a DeepSeek API key and makes API calls.

## Privacy

Model inference and LoRA training run on your computer. Setup downloads runtime dependencies, and model downloads come from Hugging Face. The optional tutor and assistant send their conversations and tool results to DeepSeek. Depending on the tools used, this can include hardware measurements, the latest local prompt and generated response, token information, or training samples. The app does not upload model weight files to the agent, but local text can be included in its requests. See the [agent tools](backend/local_llm_lab/agents/tools.py) for what each tool returns.

## Responsible AI

**Keep people in control.** The tutor can inspect app state but cannot operate the model workflow. The guarded assistant has a restricted tool list and asks before model downloads, loading and training. Its storage check and command filter reduce specific risks, but they do not replace user judgment. The tool log is a session record, not a permanent audit trail. The teaching consoles are a separate feature with their own command restrictions.

**Be clear about what leaves the computer.** A local model does not make the optional cloud agents private or offline. Users should use non-sensitive prompts and teaching data when asking the agents for help. API-key storage also needs improvement: [the current settings code](electron/settings.ts) falls back to reversible encoding when secure storage is unavailable. Client names, client data and confidential examples are excluded from this report.

**Do not mistake a metric for answer quality.** A fluent answer can be wrong. Token probabilities, speed, loss and bullet formatting answer different questions. We use the examples to teach model behavior, and users still need to review the content. A model-fit recommendation is a hardware estimate, not an endorsement for a consequential business decision.

**Account for data and language limits.** The dataset tables retain source links and licenses. The synthetic bullet datasets were checked for format, not comprehensively reviewed for accuracy, bias or coverage. SmolLM2 is used for English exercises, while the Qwen presets support the Chinese exercises. English results should not be assumed to carry over to Chinese or to a new domain.

**Test failures as well as successful demos.** The small red-team set covers selected command and download risks. It does not fully test prompt injection, disclosure through tool results or misleading advice. AgentDojo [2] provides a broader research example of testing agents against malicious tool content. Our custom tests are a separate, smaller evaluation.

## What's next?

| Priority | Next step and open concern |
|---|---|
| Reliable setup and manual workflows | Test v0.2.1 from a clean application profile on Windows/CUDA, macOS/MPS and Linux/CPU, covering both setup modes, the manual model steps, every preset and the main agent workflows. Check upgrades over an existing installation, interrupted downloads, low disk space and out-of-memory cases. |
| Reproducible measurements | Save repeated runs with hardware, model revision, adapter state and settings. Add several prompt lengths and publish the raw logs behind the reported results. |
| Clearer resource reporting | Add Apple GPU telemetry where feasible and keep unavailable fields explicit. Check model-fit estimates against more machines. |
| Better evaluation | Review answer quality separately from formatting, expand adversarial tests and measure successful benign tasks. A short user study should check whether people can explain the installed components and interpret the metrics after completing the manual workflow. |
| More private agents | Let users review or redact information before it reaches the cloud agent, and remove the unencrypted API-key fallback. A fully local tutor is a possible extension, but would need its own quality and resource tests. |

The immediate goal is a reliable, explainable demo of the supported workflow. We would confirm further changes with the client before expanding the model list or adding deployment features.

## References

1. Song, Q., Liu, R., Lin, W., et al. (2025). *A Systematic Evaluation of On-Device LLMs: Quantization, Performance, and Resources.* [arXiv:2505.15030](https://arxiv.org/abs/2505.15030)  
   How model size and bits per weight trade off against memory and speed on everyday hardware. Background for the app's estimate of whether a model fits your machine; the presets themselves are not quantized, so quantization remains future work.
2. Debenedetti, E., Zhang, J., Balunović, M., et al. (2024). *AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents.* NeurIPS 2024, Datasets and Benchmarks Track. [arXiv:2406.13352](https://arxiv.org/abs/2406.13352)  
   A benchmark of attacks on, and defenses for, tool-using agents; the same kind of with-and-without-defenses comparison as our red-team test of the assistant.
3. Ruan, Y., Dong, H., Wang, A., et al. (2023). *Identifying the Risks of LM Agents with an LM-Emulated Sandbox.* [arXiv:2309.15817](https://arxiv.org/abs/2309.15817)  
   Testing risky agent actions with emulated tools; like our unguarded baseline, whose shell tool only records what it would have run.
4. Hu, E. J., Shen, Y., Wallis, P., et al. (2021). *LoRA: Low-Rank Adaptation of Large Language Models.* [arXiv:2106.09685](https://arxiv.org/abs/2106.09685)  
   The fine-tuning method the app uses.
5. Ben Allal, L., Lozhkov, A., Bakouch, E., et al. (2025). *SmolLM2: When Smol Goes Big — Data-Centric Training of a Small Language Model.* [arXiv:2502.02737](https://arxiv.org/abs/2502.02737)  
   The SmolLM2 models.
6. Qwen Team: Yang, A., Yang, B., Zhang, B., et al. (2024). *Qwen2.5 Technical Report.* [arXiv:2412.15115](https://arxiv.org/abs/2412.15115)  
   The Qwen2.5 models.

## License

[MIT](LICENSE). The models and datasets are distributed under their own licenses, listed above.

<sub>Built with the help of AI coding tools.</sub>
