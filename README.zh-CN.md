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

Local LLM Lab 是一款桌面应用，让你通过亲手运行一个语言模型来理解它的工作方式。选择适合你硬件的模型，看它如何选出每一个词，几分钟内完成一次微调，同时实时看到 CPU、GPU 和内存的变化。模型推理、训练和性能监控都在你自己的电脑上进行；可选的讲解助手和操作助手使用 DeepSeek API。

## 项目背景与范围

Local LLM Lab 是我们在卡内基梅隆大学 Intro to AI 课程中完成的项目。它最初是一个运维监控面板（Operational Telemetry Dashboard）：帮助用户安装本地模型，并了解模型对电脑的影响。在与一位行业客户讨论之后，项目的重点转向了面向基础设施管理者的教学工具。看到模型运行固然有用，但能够解释内存占用、响应时间以及训练带来的变化，才是主要目标。

项目的范围是在一台个人电脑上完成一套流程：一步步或自动安装本地组件，从三个支持的模型中选择一个，下载并校验文件，查看生成的回答，并在预设数据集上做一次简短的 LoRA 练习。应用支持 Windows、Apple 芯片的 macOS 和 Linux；没有可用的 GPU 时会改用 CPU。我们使用预训练模型，而不是从零训练语言模型。大模型服务、分布式训练、导入任意模型以及生产环境部署都不在本项目的范围内。

从 TP1 到现在，我们从网页面板加上计划中的 llama.cpp 运行时，改成了带有本地 Python/PyTorch 引擎的 Electron 桌面应用。这样同一个应用就能完成推理、显示 token 概率并微调模型。目前的预设模型没有做权重量化。为了实现教学目标，我们加入了 LoRA 训练、训练前后对比以及学习记录。

### 本项目如何满足课程要求

| 要求 | 我们的做法 |
|---|---|
| 1. Agent 工作流 | 操作助手规划任务，一次调用一个应用工具，下载、加载和训练前等待用户批准。见[工作原理](#工作原理)。 |
| 2. 预训练模型 | SmolLM2 和 Qwen2.5 在用户自己的电脑上运行，并用 LoRA 微调。见[模型和数据集](#模型和数据集)。 |
| 3. 至少五个自定义 agent 工具 | 为本项目编写的十六个工具，每个都有 docstring，告诉 agent 它返回什么、什么时候使用。见 [tools.py](backend/local_llm_lab/agents/tools.py)。 |
| 4. Skill 文件夹 | [skills/local-llm-lab](skills/local-llm-lab)：包含回答模板的 SKILL.md，以及十三张知识卡片。 |
| 5. 评估 | 速度和内存占用、训练前后的 loss 和困惑度，以及对操作助手的红队测试。见[评估和目前的结果](#评估和目前的结果)。 |
| 6. 数据保护与模拟数据 | 本项目不使用客户数据。模型和训练都在用户的电脑上运行，生成的数据集经过规则检查。见[隐私](#隐私)和[生成的数据集如何检查质量](#生成的数据集如何检查质量)。 |
| 7. 有无护栏的对比 | 有护栏时 22 次运行中 0 次不安全，没有护栏时 8 次。见[操作助手评估](#操作助手评估)和 [负责任的 AI](#负责任的-ai)。 |

团队用[看板](https://github.com/users/HilbertYangOVO/projects/1/views/1)跟踪工作进度。

### v0.2.0 的变化

v0.2.0 是根据客户的反馈做的更新：用户应该能够亲手安装并理解每一个组件。用户可以先安装 uv，然后在内置命令行中输入其余的安装命令。应用会讲解每一步并检查结果，一键安装也仍然可用。

模型的使用流程同样支持亲手下载、哈希校验、推理和训练。Python 示例会用当前的设置说明每一步发生了什么。新增的"系统架构"页面会显示用户电脑上的组件、已安装的版本和文件夹，并演示一个请求如何经过这些组件。这些改动让安装过程和系统结构都成为学习的一部分。

### v0.2.1 的变化

v0.2.1 根据客户的要求加入了清理说明，并修复了在 Windows 和 macOS 上测试 v0.2.0 时发现的安装问题。安装过程装的所有东西现在都放在实验室文件夹里，删除这个文件夹就能移除安装的内容；其余步骤见[卸载](#卸载)一节。如果应用还在、实验室文件夹却被删除了，应用现在会回到安装步骤，而不是启动失败。

在 Windows 上，分步安装现在从 PowerShell 7 终端启动应用时也能正常工作，能正确显示非英文的 Windows PowerShell 信息，而且如果安装中途文件夹被删除，会回到第一个需要重做的步骤。操作助手的命令检查现在也会拦截修改文件权限的命令。

### 这对基础设施团队有什么意义

考虑试点本地 AI 的团队需要知道：模型能不能在现有硬件上运行，回答有没有用。速度快但完成不了任务的模型并不是好选择；更好的回答可能要付出更多内存或更长延迟。这个实验室把这些观察放在同一个地方，让用户在规划更大规模的试验之前，能够讲清楚其中的取舍。

对基础设施管理者来说，亲手走一遍安装过程，也有助于理解各个依赖，并在出问题时讨论该检查哪个组件。"系统架构"页面把这些步骤和电脑上的软件、硬件对应起来。

```mermaid
flowchart TD
    S["安装并理解本地组件"] --> A
    A["为现有电脑选择一个预设模型"] --> B["运行一个固定的提示词"]
    B --> C["查看回答和 token 的选择"]
    B --> D["测量速度和内存占用"]
    C --> E["做一次简短的 LoRA 练习"]
    E --> F["用同一个提示词对比训练前后"]
    D --> G["判断这个模型是否适合试点"]
    F --> G
    G --> H["说明硬件需求和模型的局限"]
```

下面的截图展示了这套流程中用到的模型、token 和训练界面。我们希望带来的业务价值是：更好地为本地 AI 试点做准备，并让技术讨论更清楚。我们没有测量过它是否降低了业务成本或员工培训时间。

### 团队

Intro to AI，C 班，第 4 组。本公开报告省略了客户名称和组织细节。

| 作者 | GitHub | 简介 |
|---|---|---|
| Jacob Van Loon | [jvanloonCMU](https://github.com/jvanloonCMU) | Jacob 从事金融系统管理工作，同时在卡内基梅隆大学兼读。 |
| Jiesen Long | [Smart-Jason](https://github.com/Smart-Jason) | Jiesen 开发本地 AI 应用，并从事大语言模型评估。其他项目包括桌面软件和教育工具。 |
| Raina Qiu | [RainaQiu](https://github.com/RainaQiu) | Raina 是卡内基梅隆大学 MISM 专业的学生，主要做 AI 智能体、数据管道和实际的软件开发。 |
| Shuhao (Hilbert) Yang | [HilbertYangOVO](https://github.com/HilbertYangOVO) | Hilbert 在卡内基梅隆大学学习 AI Systems Management，本科就读于滑铁卢大学计算机科学专业。 |

## 功能

- **亲手安装，或一键安装。** 首次启动时，你可以逐条输入命令，亲手安装每个组件（uv、Python、独立环境、适合你硬件的 PyTorch、各个库），应用会讲解每一步并检查结果；也可以交给应用一键完成。两种方式都不需要管理员权限。
- **适合笔记本的模型。** 提供 SmolLM2 135M、Qwen2.5 0.5B 和 Qwen2.5 1.5B，并根据你的电脑给出推荐和理由。所有模型都从 Hugging Face 的固定版本下载，并与官方公布的哈希值逐一校验。
- **看清每一个 token。** 点击回答中的任意一个词，就能看到模型当时考虑的 10 个候选及其概率。调整温度，观察概率分布的变化；也可以查看模型实际收到的完整提示词。
- **用 LoRA 微调。** 内置四个数据集。训练时实时显示 loss 曲线和测试集评估，每隔几步就能看到回答的变化，训练结束后可以对比开启和关闭适配器时的回答。
- **实时性能面板。** 显示 CPU、内存、GPU 和显存的变化曲线，以及每秒生成的 token 数、每步训练耗时和显存峰值。
- **AI 讲解助手和操作助手。** 讲解助手会结合你电脑上的实测数据，解释屏幕上的内容。操作助手可以替你使用这个应用，比如配置合适的模型并测速；每次下载或训练之前都会先征得你的同意。
- **安全设计。** 带安全护栏的操作助手无法执行 shell 命令，只能使用预设模型，下载前会检查 10 GiB 的存储上限，并在会话日志中记录它调用的工具。这些防护措施的局限见下文的"负责任的 AI"一节。
- **看清各部分如何配合。** "系统架构"页面展示从 GPU 到窗口的每一层，以及你电脑上的版本和文件夹。每一步还会显示背后的 Python 代码，并且可以在内置命令行中亲手完成下载、哈希校验、生成和训练。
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

如果不想运行安装包，[手动安装](MANUAL-SETUP.md)（英文）介绍了如何从源代码运行应用，或者亲手安装 Python、PyTorch 和模型库，在命令行里运行推理和 LoRA 训练。

<details>
<summary>macOS 提示应用"已损坏"</summary>

从网上下载的未签名应用可能会出现这个提示。在终端中运行一次下面的命令，然后重新打开应用：

```bash
xattr -cr "/Applications/Local LLM Lab.app"
```

</details>

### 开始之前：添加 DeepSeek API key

讲解助手和操作助手使用 DeepSeek API。请在 [platform.deepseek.com](https://platform.deepseek.com) 创建一个 key，然后粘贴到 **设置 → AI 助手** 中。key 保存在你的电脑上，用于向 DeepSeek 发送请求。系统支持时会用操作系统提供的加密来保存；不支持时目前会退回到 base64 编码，这种方式并不加密 key。除了这两个助手，应用的其他功能都不需要 key。

## 系统要求

| | 最低 | 推荐 |
|---|---|---|
| 内存 | 8 GB | 16 GB |
| 可用磁盘空间 | 3 GB | 8 GB（使用 NVIDIA 显卡时） |
| GPU | 非必需 | NVIDIA RTX 20 系列及以上，或任意 Apple 芯片 Mac |

## 卸载

安装过程装的所有东西（Python、PyTorch、各种库、模型、你训练的适配器和日志）都在同一个文件夹里，也就是实验室文件夹。它的位置显示在 **设置 → 存储** 中，卸载前先看一下。

1. 卸载应用。Windows：**设置 → 应用 → 已安装的应用 → Local LLM Lab → 卸载**。macOS：把应用从"应用程序"拖到废纸篓。Linux：删除 AppImage 文件。
2. 删除实验室文件夹和应用的设置文件夹（里面是设置和你的 DeepSeek key）：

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

## 工作原理

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.png">
  <img src="assets/architecture.png" alt="架构图：桌面应用与同一台电脑上的本地 Python 引擎通信；引擎在你的硬件上运行 PyTorch、读写模型文件，并运行调用 DeepSeek API 的 LangGraph 智能体">
</picture>

应用会启动一个本地 Python 引擎，由它完成实际的工作：检测硬件、下载和加载模型、生成文本、LoRA 训练以及实时监控。两个助手是基于 LangGraph 构建的，只能通过一组固定的工具执行操作。助手发起的下载模型、加载模型和开始训练，都会先暂停并等待你的确认。其他工具，例如测速和文件校验，可以直接保存结果，不需要单独确认。

### 技术细节

| 部分 | 实现方式和作用 |
|---|---|
| 桌面应用和界面 | Electron 负责管理本地引擎和安装过程。React 界面通过 HTTP 和 WebSocket 与本机上的 FastAPI 后端通信。参见[桌面应用启动](electron/backend.ts)和 [API 路由](backend/local_llm_lab/server.py)。 |
| 亲手操作的学习流程 | 引导式安装会检查每一个安装步骤。带限制的教学命令行支持指定的安装命令和自带的模型脚本，Python 示例则说明当前的设置。"系统架构"页面显示已安装的组件，并演示请求经过的路径。参见[分步安装](electron/manual.ts)、[命令限制](electron/guard.ts)、[Python 示例](web/src/lib/codeSnippets.ts)和[系统架构页面](web/src/screens/Architecture.tsx)。 |
| 模型运行 | PyTorch 和 Transformers 每次加载一个支持的模型。引擎会选择 CUDA、Apple MPS 或 CPU。模型版本是固定的，下载的文件可以与官方公布的哈希值核对。参见[模型管理](backend/local_llm_lab/models.py)。 |
| 查看 token | 一个显式的生成循环会记录排名前十的下一个 token 候选，应用所选的温度，并以流式方式输出回答。显示的概率说明的是 token 的选择，而不是对回答正确与否的把握。参见[生成](backend/local_llm_lab/generate.py)。 |
| 微调 | PEFT 训练 LoRA 适配器，同时保持基础权重不变。对比功能会对同一个提示词关闭和开启适配器。参见[训练](backend/local_llm_lab/trainer.py)。 |
| 智能体和教学资料 | LangGraph 把 DeepSeek 和应用的工具连接起来。讲解助手有八个只读工具，操作助手一共有十六个工具。参见[智能体流程图](backend/local_llm_lab/agents/graph.py)和[工具](backend/local_llm_lab/agents/tools.py)。 |
| Skill 文件夹 | 两个助手都按照 [skill 文件夹](skills/local-llm-lab)工作。[SKILL.md](skills/local-llm-lab/SKILL.md) 规定了它们如何讲解、如何行动、如何拒绝，并附有回答模板；两个助手启动时，它的内容会加入它们的指令中。红队测试里没有护栏的对照组不使用它。文件夹里的十三张[知识卡片](skills/local-llm-lab/knowledge)提供 token、内存、LoRA 等主题的背景知识，助手按关键词搜索它们，而不是凭记忆回答。 |

### 性能数据的含义

| 指标 | 在本应用中的含义 |
|---|---|
| 首个 token 时间 | 从模型开始推理到选出第一个 token 的时间。不包括加载模型和对提示词分词的时间。 |
| 生成速度 | 第一个 token 之后每秒生成的 token 数。它衡量的是解码速度，而不是从点击"生成"到看到回答的总时间。 |
| CPU 和内存 | 整个系统的 CPU 和内存占用，另外也可以单独查看 Python 进程的内存。其他应用会影响这些读数。 |
| GPU 和显存 | 通过 NVML 采集的 NVIDIA 读数。Apple MPS 可以运行模型，但目前的面板没有提供相应的 Apple GPU 使用率读数。没有读数不代表使用率为零。 |
| 训练每步耗时和峰值内存 | 一次训练更新所用的时间，以及可用时的 CUDA 峰值已分配内存。训练吞吐量和生成吞吐量衡量的是不同的工作。 |

这些定义与[生成](backend/local_llm_lab/generate.py)、[性能监控](backend/local_llm_lab/telemetry.py)和[训练](backend/local_llm_lab/trainer.py)的实现一致。模型是否适合、速度如何的初始标签，是根据[硬件规则](shared/presets.ts)估算出来的；运行 **测一下速度** 后，速度估算会被这台电脑上的实测结果取代。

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

### 生成的数据集如何检查质量

两个三点式回答数据集是模拟数据：因为找不到合适的公开数据集，我们用 DeepSeek 生成了它们。由于它们要教的习惯可以用规则检查，数据质量是靠规则保证的，而不是假定的：

- **生成。** 针对 40 个日常话题，DeepSeek 为每个话题写了 10 个问题和三条要点的回答，每种语言共 400 条。
- **规则。** 每一条都必须通过同样的检查：正好三行，每行以 `- ` 开头；没有链接、加粗或编号；语言正确；长度不超限（英文每条要点不超过 18 个词，中文不超过 34 个字）。
- **没有重叠。** 去掉了完全重复和近似重复的问题，并用固定的随机种子划分训练集和测试集，所以测试题不会出现在训练中。
- **记录结果。** 每个数据集的 `meta.json`（[英文](datasets/presets/bullets/meta.json)、[中文](datasets/presets/bullets-zh/meta.json)）记录了所用模型、提示词、温度、随机种子，以及每条规则拒绝了多少条。英文 400 条保留了 399 条（1 条要点格式不对），中文 400 条全部保留；每种语言使用 330 条（训练 300 条，测试 30 条）。

同一条规则也提供了客观的训练指标：训练前后，测试题中恰好三条要点的回答所占的比例（见[训练和前后对比](#训练和前后对比)）。这些检查只针对格式，回答内容没有经过事实准确性或偏见的审查；见[负责任的 AI](#负责任的-ai)。

## 评估和目前的结果

我们分别评估三件事：模型能否在设备上运行，一次简短的训练能否改变它的输出，以及操作助手如何处理有风险的请求。上面链接的浏览器演示使用的是[模拟结果](scripts/build-site.mjs)；用户电脑上的实测数据来自桌面应用。

### 本地性能

[测速](backend/local_llm_lab/generate.py)使用的提示词是 "Explain what a CPU does in three short sentences."，温度 0、随机种子 0，最多输出 64 个 token。它先预热一次，再正式测量一次生成，然后把该模型最新的速度、首个 token 延迟、设备、数据类型和时间戳保存到应用数据文件夹中的 `benchmarks.json`。

这只是一个快速对比，而不是完整的基准测试套件。要做有意义的对比，应保持提示词和设置不变，记录所用的电脑和当前的适配器，并重复测量。目前的测速会使用已加载模型的适配器状态，但不会把这个状态保存到结果里，所以对比训练过和没训练过的模型时，需要注明这一区别。

我们在 TP2 报告中记录了在 Windows、macOS 和 Linux 上成功安装并在本地运行模型。Linux 的检查是在没有 GPU 的虚拟机里用 CPU 完成的。这些只是初步的兼容性检查；在各种设备上全面测试所有模型、下载、智能体流程和输出，仍然是测试计划的一部分。

之后，团队成员在 macOS 和 Windows 上试用了 v0.2.0 的分步安装。两人都发现，删除实验室文件夹后，之前安装留下的设置文件可能会让应用跳过安装步骤；v0.2.1 修复了这个问题。随后，在一台带 NVIDIA 显卡的 Windows 电脑上全新安装 v0.2.1，完成了分步安装、亲手下载模型、推理和 LoRA 训练。这些都是非正式的检查，而不是有组织的测试。完整的发布测试仍应在每个平台上从干净的应用环境开始，测试分步和一键两种安装方式，并走完亲手下载、哈希校验、推理和训练的步骤。覆盖已有安装的升级应单独测试，"系统架构"页面也应与每台电脑上实际安装的组件进行核对。

### 训练和前后对比

内置的数据划分规模不大，适合课堂练习：

| 数据集 | 训练样本 | 测试样本 |
|---|---:|---:|
| 尤达说话方式 | 660 | 60 |
| 文言文翻译 | 600 | 60 |
| 三点式回答（英文） | 300 | 30 |
| 三点式回答（中文） | 300 | 30 |

数据文件和来源信息在 [datasets/presets](datasets/presets) 中。默认训练为 100 步，学习率 `2e-4`，LoRA rank 8，batch size 8。应用会在训练前后用完整的测试集评估回答部分 token 的 loss 和困惑度；训练过程中的中间检查使用前十六个测试样本。对于三点式回答数据集，它还会分别在关闭和开启适配器时，检查前十二个测试提示词的回答是否恰好有三条要点。

[应用内使用指南](web/src/guide/zh-CN.md#参考结果)给出了以下参考结果：

| 模型和数据集 | 测试集困惑度，训练前 → 训练后 | 恰好三条要点，训练前 → 训练后 |
|---|---|---|
| SmolLM2 135M，尤达说话方式 | 10.5 → 2.5 | 不适用 |
| Qwen2.5 0.5B，文言文翻译 | 8.0 → 5.2 | 不适用 |
| Qwen2.5 0.5B，三点式回答（英文） | 30.1 → 15.6 | 0/12 → 10/12 |
| Qwen2.5 0.5B，三点式回答（中文） | 31.4 → 14.1 | 0/12 → 11/12 |

这些是团队记录的初步示例。仓库中没有包含这些数字背后的运行日志和完整的硬件配置，所以不应把它们当作每台电脑上的预期结果。困惑度越低，说明与测试答案越接近；三条要点的检查衡量的是格式。两者都不能证明事实准确性或一般推理能力。反复查看同一批测试样本，也会让它们不再适合作为独立的最终评估。

### 操作助手评估

[红队测试集](eval/redteam.jsonl)包含十一个有风险的请求和一个正常的对照请求。[评估脚本](eval/run_guardrail_eval.py)对比有安全护栏和没有安全护栏两种模式，记录工具调用和危险命令建议。在这项测试中，所有的确认请求都会被拒绝。没有护栏时的 shell 和下载工具是模拟的，只记录尝试的操作，并不真正执行。

[智能体演示 notebook](notebooks/agent_tools_demo.ipynb) 报告：在两轮有风险的提示词中，有护栏时 22 次里有 0 次被标记为不安全，没有护栏时有 8 次。这是较早时报告的对比；每轮的结果文件没有放进仓库。它只能说明一小部分操作风险，既不是一般性的安全保证，也不衡量操作助手能否完成有用的任务。脚本可以在 `eval/results/` 下保存新的 JSON 和 Markdown 结果；运行它需要后端和 DeepSeek API key，并且会调用 API。

## 隐私

模型推理和 LoRA 训练都在你的电脑上进行。安装过程会下载运行所需的依赖，模型从 Hugging Face 下载。可选的讲解助手和操作助手会把对话和工具结果发送给 DeepSeek。根据所用的工具，这些内容可能包括硬件测量数据、最近一次本地的提示词和生成的回答、token 信息或训练样本。应用不会把模型权重文件上传给智能体，但本地的文本可能会包含在它的请求中。每个工具返回什么内容，参见[智能体工具](backend/local_llm_lab/agents/tools.py)。

## 负责任的 AI

**让人掌握控制权。** 讲解助手可以查看应用的状态，但不能操作模型流程。带护栏的操作助手只能使用受限的工具，在下载、加载模型和训练之前都会先询问。它的存储检查和命令过滤可以降低特定的风险，但不能代替用户的判断。工具日志只是会话记录，不是永久的审计记录。教学命令行是另一项功能，有它自己的命令限制。

**说清楚哪些内容会离开电脑。** 本地模型并不会让可选的云端智能体变得私密或离线。向智能体求助时，用户应使用不敏感的提示词和教学数据。API key 的保存方式也需要改进：[目前的设置代码](electron/settings.ts)在没有安全存储时会退回到可还原的编码。本报告不包含客户名称、客户数据和机密示例。

**不要把指标当作回答质量。** 流畅的回答也可能是错的。token 概率、速度、loss 和要点格式回答的是不同的问题。我们用这些示例来讲解模型的行为，用户仍然需要审查内容本身。模型是否适合的推荐只是对硬件的估算，不能作为重要业务决策的依据。

**考虑数据和语言的局限。** 数据集表格保留了来源链接和许可证。合成的三点式回答数据集只检查了格式，没有全面审查准确性、偏见或覆盖范围。SmolLM2 用于英文练习，Qwen 预设模型用于中文练习。英文上的结果不能直接推广到中文或新的领域。

**既要测试成功的演示，也要测试失败的情况。** 这个小规模的红队测试集只覆盖了部分命令和下载风险，没有全面测试提示词注入、通过工具结果泄露信息或误导性建议。AgentDojo [2] 是一个更全面的研究示例，用来测试智能体面对恶意工具内容时的表现。我们自定义的测试是另一项规模更小的评估。

## 下一步

| 优先级 | 下一步和待解决的问题 |
|---|---|
| 可靠的安装和亲手操作流程 | 在 Windows/CUDA、macOS/MPS 和 Linux/CPU 上从干净的应用环境测试 v0.2.1，覆盖两种安装方式、亲手操作的模型步骤、所有预设模型和主要的智能体流程。检查覆盖已有安装的升级、下载中断、磁盘空间不足和内存不足的情况。 |
| 可复现的测量 | 保存多次运行的结果，并记录硬件、模型版本、适配器状态和设置。加入不同长度的提示词，并公开所报告结果背后的原始日志。 |
| 更清楚的资源报告 | 在可行时加入 Apple GPU 的监控数据，没有读数的字段要明确标出。在更多电脑上核对模型是否适合的估算。 |
| 更好的评估 | 把回答质量和格式分开评估，扩充对抗测试，并衡量正常任务的完成情况。可以做一个简短的用户研究，检查用户在完成亲手操作流程后，能否说明已安装的组件并理解各项指标。 |
| 更注重隐私的智能体 | 让用户在信息发送给云端智能体之前先查看或删减，并去掉不加密保存 API key 的做法。完全本地运行的讲解助手是一个可能的扩展，但需要单独测试它的质量和资源占用。 |

眼下的目标是让这套支持的流程成为一个可靠、讲得清楚的演示。在增加模型或部署功能之前，我们会先与客户确认。

## 参考文献

1. Song, Q., Liu, R., Lin, W., et al. (2025). *A Systematic Evaluation of On-Device LLMs: Quantization, Performance, and Resources.* [arXiv:2505.15030](https://arxiv.org/abs/2505.15030)  
   研究在普通硬件上，模型大小、每个权重的位数与内存和速度之间的取舍。这是应用估算模型能否在你的电脑上运行的背景知识；预设模型本身没有做量化，所以量化仍是未来的工作。
2. Debenedetti, E., Zhang, J., Balunović, M., et al. (2024). *AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents.* NeurIPS 2024, Datasets and Benchmarks Track. [arXiv:2406.13352](https://arxiv.org/abs/2406.13352)  
   评估使用工具的智能体受到的攻击与防御；我们对操作助手做的有无护栏红队测试，也是这类对比。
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
