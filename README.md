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

Local LLM Lab is a desktop app for understanding language models by actually running one. Pick a model that fits your hardware, watch it choose each word, fine-tune it in a couple of minutes, and see your CPU, GPU and memory respond the whole time. Everything runs on your own machine.

## Features

- **Set it up yourself, or in one click.** On first launch you can install every component by hand (uv, Python, an isolated environment, the PyTorch build for your hardware, the libraries), one command at a time, while the app explains each one and checks the result. Or let the app do it all. Either way, no administrator rights.
- **Models that fit your laptop.** SmolLM2 135M, Qwen2.5 0.5B and Qwen2.5 1.5B, with a recommendation for your machine and the reason behind it. Every model is downloaded from a fixed version on Hugging Face and verified against its published hashes.
- **See every token.** Click any word in an answer to see the ten candidates the model considered and how likely each one was. Change the temperature and watch the distribution shift, or view the exact prompt the model receives.
- **Fine-tune with LoRA.** Four ready-to-use datasets. Follow the loss curve and a held-out evaluation live, watch the answers change every few steps, then compare the model with and without your adapter.
- **Live performance dashboard.** CPU, RAM, GPU and VRAM over time, plus tokens per second, time per training step and peak memory.
- **An AI tutor and an assistant.** The tutor explains what is on screen using your own measurements. The assistant can operate the app for you, such as setting up the right model and benchmarking it, and asks for approval before every download or training run.
- **Safe by design.** The assistant has no shell access, can only use the preset models, stays within a 10 GB disk budget, and every action it takes is logged.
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

<details>
<summary>macOS says the app is damaged</summary>

This happens with unsigned apps downloaded from the internet. Run this once in Terminal, then open the app again:

```bash
xattr -cr "/Applications/Local LLM Lab.app"
```

</details>

### Before you start: add a DeepSeek API key

The tutor and the assistant run on the DeepSeek API. Create a key at [platform.deepseek.com](https://platform.deepseek.com), then paste it into **Settings → AI agents**. The key is stored encrypted on your computer and is only ever sent to DeepSeek. Everything else in the app works without a key.

## System requirements

| | Minimum | Recommended |
|---|---|---|
| Memory | 8 GB | 16 GB |
| Free disk space | 3 GB | 8 GB with an NVIDIA GPU |
| GPU | Not required | NVIDIA RTX 20 series or newer, or any Apple Silicon Mac |

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.png">
  <img src="assets/architecture.png" alt="Architecture: the desktop app talks to a local Python engine on the same computer, which runs PyTorch on your hardware, reads and writes model files, and hosts the LangGraph agents that call the DeepSeek API">
</picture>

The app starts a local Python engine that does the real work: hardware detection, downloading and loading models, generation, LoRA training and live telemetry. The two agents are LangGraph graphs that can only act through a fixed set of tools, and any tool that changes your computer pauses for your approval.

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

## Privacy

Models run entirely on your computer. The app only connects to the internet to download models from Hugging Face and, if you use the tutor or the assistant, to send your messages and the app's measurements to DeepSeek. Your files are never uploaded.

## Uninstall

Everything setup installs (Python, PyTorch, the libraries, models, your trained adapters and the logs) lives in one folder, the lab folder. **Settings → Storage** shows where it is; check it before you uninstall.

1. Remove the app. Windows: **Settings → Apps → Installed apps → Local LLM Lab → Uninstall**. macOS: move the app from Applications to the Trash. Linux: delete the AppImage.
2. Delete the lab folder and the app's settings folder (settings and your encrypted DeepSeek key):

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

## References

1. Song, Q., Liu, R., Lin, W., et al. (2025). *A Systematic Evaluation of On-Device LLMs: Quantization, Performance, and Resources.* [arXiv:2505.15030](https://arxiv.org/abs/2505.15030)  
   How model size and bits per weight trade off against memory and speed on everyday hardware; informs which model the app recommends for your machine.
2. Debenedetti, E., Zhang, J., Balunović, M., et al. (2024). *AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents.* [arXiv:2406.13352](https://arxiv.org/abs/2406.13352)  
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
