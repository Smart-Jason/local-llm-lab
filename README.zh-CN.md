<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.png">
    <img src="assets/logo-light.png" width="96" alt="Local LLM Lab">
  </picture>
</p>

<h1 align="center">Local LLM Lab</h1>

<p align="center">在自己的笔记本上运行、观察并微调小型语言模型。</p>

<p align="center">
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest"><img src="https://img.shields.io/github/v/release/Smart-Jason/local-llm-lab?label=release" alt="最新版本"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-informational" alt="Windows、macOS 和 Linux">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT 许可证"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <b>简体中文</b> · <a href="README.zh-TW.md">繁體中文</a>
</p>

<p align="center">
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-win-x64.exe"><b>下载 Windows 版</b></a> ·
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-mac-arm64.dmg"><b>macOS（Apple 芯片）</b></a> ·
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-linux-x86_64.AppImage"><b>Linux</b></a>
</p>

<p align="center">
  <a href="https://smart-jason.github.io/local-llm-lab/demo/">在浏览器里试用交互演示</a> · <a href="https://colab.research.google.com/github/Smart-Jason/local-llm-lab/blob/main/notebooks/model_pipeline_demo.ipynb">在 Colab 运行代码演示</a> · <a href="https://colab.research.google.com/github/Smart-Jason/local-llm-lab/blob/main/notebooks/agent_tools_demo.ipynb">在 Colab 运行智能体演示</a> · <a href="https://smart-jason.github.io/local-llm-lab/">项目网站</a>
</p>

![推理实验室：回答中的每个 token 都可以查看](assets/screenshots/inference-lab.png)

Local LLM Lab 是一款桌面应用，让你通过亲手运行一个语言模型来理解它的工作方式。选择适合你硬件的模型，看它如何选出每一个词，几分钟内完成一次微调，同时实时看到 CPU、GPU 和内存的变化。所有计算都在你自己的电脑上完成。

## 功能

- **亲手安装，或一键安装。** 首次启动时，你可以逐条输入命令，亲手安装每个组件（uv、Python、独立环境、适合你硬件的 PyTorch、各个库），应用会讲解每一步并检查结果；也可以交给应用一键完成。两种方式都不需要管理员权限。
- **适合笔记本的模型。** 提供 SmolLM2 135M、Qwen2.5 0.5B 和 Qwen2.5 1.5B，并根据你的电脑给出推荐和理由。所有模型都从 Hugging Face 的固定版本下载，并与官方公布的哈希值逐一校验。
- **看清每一个 token。** 点击回答中的任意一个词，就能看到模型当时考虑的 10 个候选及其概率。调整温度，观察概率分布的变化；也可以查看模型实际收到的完整提示词。
- **用 LoRA 微调。** 内置四个数据集。训练时实时显示 loss 曲线和测试集评估，每隔几步就能看到回答的变化，训练结束后可以对比开启和关闭适配器时的回答。
- **实时性能面板。** 显示 CPU、内存、GPU 和显存的变化曲线，以及每秒生成的 token 数、每步训练耗时和显存峰值。
- **AI 讲解助手和操作助手。** 讲解助手会结合你电脑上的实测数据，解释屏幕上的内容。操作助手可以替你使用这个应用，比如配置合适的模型并测速；每次下载或训练之前都会先征得你的同意。
- **安全设计。** 操作助手无法执行 shell 命令，只能使用预设模型，磁盘占用不超过 10 GB，并且它的每个操作都有记录。
- **看清各部分如何配合。** “系统架构”页面展示从 GPU 到窗口的每一层，以及你电脑上的版本和文件夹。每一步还会显示背后的 Python 代码，并且可以在内置命令行中亲手完成下载、哈希校验、生成和训练。
- **边用边学。** 使用过程中会逐步解锁各个知识点，内置的使用指南会说明每一个界面。支持英文、简体中文和繁体中文，提供浅色和深色主题。

## 截图

**亲手安装**：每个组件对应一条由你输入的命令。应用会讲解这条命令、拒绝课程范围以外的操作，并检查结果。

![在第 0 步亲手安装 PyTorch](assets/screenshots/setup.png)

**系统架构**：从 GPU 到窗口的每一层，以及你电脑上的版本和文件夹。跟随一个请求，可以看到它依次经过哪些部分。

![系统架构页面：跟随一次生成回答](assets/screenshots/architecture.png)

**训练**：loss 曲线、实时资源占用，以及同一道测试题每隔几步的回答。

![用 LoRA 训练模型](assets/screenshots/training.png)

**训练前后对比**：同一个模型、同一个提示词，分别关闭和开启适配器。

![对比训练前后的回答](assets/screenshots/compare.png)

**模型列表**：根据你的硬件给出推荐，并估算内存占用和速度。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/models.png">
  <img src="assets/screenshots/models-light.png" alt="模型列表">
</picture>

## 下载

| 系统 | 安装包 | 首次打开 |
|---|---|---|
| Windows 10 / 11（x64） | [LocalLLMLab-win-x64.exe](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-win-x64.exe) | 如果出现"Windows 已保护你的电脑"，选择 **更多信息 → 仍要运行**。出现这个提示是因为安装包还没有代码签名，Windows 不认识发布者。 |
| macOS 14+（Apple 芯片） | [LocalLLMLab-mac-arm64.dmg](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-mac-arm64.dmg) | 把应用拖到"应用程序"文件夹。如果 macOS 阻止打开，前往 **系统设置 → 隐私与安全性**，点击 **仍要打开**。 |
| Linux（x64） | [LocalLLMLab-linux-x86_64.AppImage](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-linux-x86_64.AppImage) | 给文件加上可执行权限，然后打开。 |

安装包约 130 MB。首次启动时，你可以一步步亲手安装，或一键安装适合你硬件的 Python 和 PyTorch（0.3 到 3 GB），下载大约需要 2 到 5 分钟。安装包目前还没有代码签名，所以第一次打开时系统会请你确认。

<details>
<summary>macOS 提示应用"已损坏"</summary>

从网上下载的未签名应用可能会出现这个提示。在终端中运行一次下面的命令，然后重新打开应用：

```bash
xattr -cr "/Applications/Local LLM Lab.app"
```

</details>

### 开始之前：添加 DeepSeek API key

讲解助手和操作助手使用 DeepSeek API。请在 [platform.deepseek.com](https://platform.deepseek.com) 创建一个 key，然后粘贴到 **设置 → AI 助手** 中。key 会加密保存在你的电脑上，只会发送给 DeepSeek。除了这两个助手，应用的其他功能都不需要 key。

## 系统要求

| | 最低 | 推荐 |
|---|---|---|
| 内存 | 8 GB | 16 GB |
| 可用磁盘空间 | 3 GB | 8 GB（使用 NVIDIA 显卡时） |
| GPU | 非必需 | NVIDIA RTX 20 系列及以上，或任意 Apple 芯片 Mac |

## 工作原理

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.png">
  <img src="assets/architecture.png" alt="架构图：桌面应用与同一台电脑上的本地 Python 引擎通信；引擎在你的硬件上运行 PyTorch、读写模型文件，并运行调用 DeepSeek API 的 LangGraph 智能体">
</picture>

应用会启动一个本地 Python 引擎，由它完成实际的工作：检测硬件、下载和加载模型、生成文本、LoRA 训练以及实时监控。两个助手是基于 LangGraph 构建的，只能通过一组固定的工具执行操作；任何会改动你电脑的工具，都会先暂停并等待你的确认。

## 模型和数据集

| 模型 | 大小 | 许可证 |
|---|---|---|
| [SmolLM2 135M Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) | 0.27 GB | Apache-2.0 |
| [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) | 0.99 GB | Apache-2.0 |
| [Qwen2.5 1.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) | 3.09 GB | Apache-2.0 |

| 数据集 | 模型会学到什么 | 来源 |
|---|---|---|
| 尤达说话方式 | 尤达的倒装语序 | [dvgodoy/yoda_sentences](https://huggingface.co/datasets/dvgodoy/yoda_sentences)（Apache-2.0） |
| 文言文翻译 | 把现代汉语翻译成文言文 | [xmj2002/Chinese_modern_classical](https://huggingface.co/datasets/xmj2002/Chinese_modern_classical)（Apache-2.0） |
| 三点式回答（英文、中文） | 用恰好三条要点回答问题 | 本项目使用 DeepSeek 生成，并经过规则检查筛选 |

## 隐私

模型完全在你的电脑上运行。应用只在两种情况下联网：从 Hugging Face 下载模型；以及在你使用两个助手时，把你的消息和应用的测量数据发送给 DeepSeek。你的文件不会被上传。

## 卸载

安装过程装的所有东西（Python、PyTorch、各种库、模型、你训练的适配器和日志）都在同一个文件夹里，也就是实验室文件夹。它的位置显示在 **设置 → 存储** 中，卸载前先看一下。

1. 卸载应用。Windows：**设置 → 应用 → 已安装的应用 → Local LLM Lab → 卸载**。macOS：把应用从"应用程序"拖到废纸篓。Linux：删除 AppImage 文件。
2. 删除实验室文件夹和应用的设置文件夹（里面是设置和加密保存的 DeepSeek key）：

| 系统 | 实验室文件夹（默认） | 设置文件夹 |
|---|---|---|
| Windows | `%LOCALAPPDATA%\LocalLLMLab` | `%APPDATA%\Local LLM Lab` |
| macOS | `~/Library/Application Support/LocalLLMLab` | `~/Library/Application Support/Local LLM Lab` |
| Linux | `~/.local/share/local-llm-lab` | `~/.config/Local LLM Lab` |

3. 如果你用的是分步安装，第一步会为你的用户账户安装 uv 这个常用工具（在 `~/.local/bin`，并加入 PATH）。一键安装用的是应用自带的 uv。可以保留 uv，也可以按照 [uv 的卸载说明](https://docs.astral.sh/uv/getting-started/installation/#uninstallation) 删除。

<details>
<summary>用 v0.2.0 或更早的版本安装过？</summary>

这些版本还会在 `~/.local/bin` 留下一个 `python3.12` 快捷方式，在 Windows 上还会留下一条注册表项。分步安装还会把 Python 和 uv 的下载缓存放在 uv 自己的文件夹里。请在卸载 uv 之前运行下面的命令删除它们。如果你在其他项目里也用 uv，请跳过前两行。

Windows（PowerShell）：

```powershell
uv cache clean
Remove-Item -Recurse -Force "$(uv python dir)"
Remove-Item "$HOME\.local\bin\python3.12.exe" -ErrorAction SilentlyContinue
Get-ChildItem "HKCU:\Software\Python\Astral" -ErrorAction SilentlyContinue | Where-Object PSChildName -like "CPython3.12*" | Remove-Item -Recurse
```

macOS 和 Linux：

```bash
uv cache clean
rm -rf "$(uv python dir)"
rm -f ~/.local/bin/python3.12
```

</details>

## 参考文献

1. Song, Q., Liu, R., Lin, W., et al. (2025). *A Systematic Evaluation of On-Device LLMs: Quantization, Performance, and Resources.* [arXiv:2505.15030](https://arxiv.org/abs/2505.15030)  
   研究在普通硬件上，模型大小、每个权重的位数与内存和速度之间的取舍；我们据此为每台电脑推荐模型。
2. Debenedetti, E., Zhang, J., Balunović, M., et al. (2024). *AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents.* [arXiv:2406.13352](https://arxiv.org/abs/2406.13352)  
   评估使用工具的智能体受到的攻击与防御；我们对助手做的有无安全护栏红队测试，也是这类对比。
3. Ruan, Y., Dong, H., Wang, A., et al. (2023). *Identifying the Risks of LM Agents with an LM-Emulated Sandbox.* [arXiv:2309.15817](https://arxiv.org/abs/2309.15817)  
   用模拟的工具测试智能体的危险操作；和我们无护栏对照组的做法一样：它的 shell 工具只记录、不执行。
4. Hu, E. J., Shen, Y., Wallis, P., et al. (2021). *LoRA: Low-Rank Adaptation of Large Language Models.* [arXiv:2106.09685](https://arxiv.org/abs/2106.09685)  
   应用使用的微调方法。
5. Ben Allal, L., Lozhkov, A., Bakouch, E., et al. (2025). *SmolLM2: When Smol Goes Big — Data-Centric Training of a Small Language Model.* [arXiv:2502.02737](https://arxiv.org/abs/2502.02737)  
   SmolLM2 模型。
6. Qwen Team: Yang, A., Yang, B., Zhang, B., et al. (2024). *Qwen2.5 Technical Report.* [arXiv:2412.15115](https://arxiv.org/abs/2412.15115)  
   Qwen2.5 模型。

## 许可证

[MIT](LICENSE)。模型和数据集遵循各自的许可证，见上表。

<sub>Built with the help of AI coding tools.</sub>
