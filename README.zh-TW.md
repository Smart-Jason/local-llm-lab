<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.png">
    <img src="assets/logo-light.png" width="96" alt="Local LLM Lab">
  </picture>
</p>

<h1 align="center">Local LLM Lab</h1>

<p align="center">在自己的筆電上執行、觀察並微調小型語言模型。</p>

<p align="center">
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest"><img src="https://img.shields.io/github/v/release/Smart-Jason/local-llm-lab?label=release" alt="最新版本"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-informational" alt="Windows、macOS 與 Linux">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT 授權"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <b>繁體中文</b>
</p>

<p align="center">
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-win-x64.exe"><b>下載 Windows 版</b></a> ·
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-mac-arm64.dmg"><b>macOS（Apple 晶片）</b></a> ·
  <a href="https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-linux-x86_64.AppImage"><b>Linux</b></a>
</p>

<p align="center">
  <a href="https://smart-jason.github.io/local-llm-lab/demo/">在瀏覽器裡試用互動展示</a> · <a href="https://colab.research.google.com/github/Smart-Jason/local-llm-lab/blob/main/notebooks/model_pipeline_demo.ipynb">在 Colab 執行程式碼展示</a> · <a href="https://colab.research.google.com/github/Smart-Jason/local-llm-lab/blob/main/notebooks/agent_tools_demo.ipynb">在 Colab 執行智慧代理展示</a> · <a href="https://smart-jason.github.io/local-llm-lab/">專案網站</a>
</p>

![推論實驗室：回答中的每個 token 都可以查看](assets/screenshots/inference-lab.png)

Local LLM Lab 是一款桌面應用程式，讓你透過親手執行一個語言模型來理解它的運作方式。選擇適合你硬體的模型，看它如何選出每一個詞，幾分鐘內完成一次微調，同時即時看到 CPU、GPU 與記憶體的變化。所有運算都在你自己的電腦上完成。

## 功能

- **親手安裝，或一鍵安裝。** 首次啟動時，你可以逐一輸入指令，親手安裝每個元件（uv、Python、獨立環境、適合你硬體的 PyTorch、各個函式庫），應用程式會講解每一步並檢查結果；也可以交給應用程式一鍵完成。兩種方式都不需要系統管理員權限。
- **適合筆電的模型。** 提供 SmolLM2 135M、Qwen2.5 0.5B 與 Qwen2.5 1.5B，並依你的電腦給出推薦與理由。所有模型都從 Hugging Face 的固定版本下載，並與官方公布的雜湊值逐一驗證。
- **看清每一個 token。** 點擊回答中的任意一個詞，就能看到模型當時考慮的 10 個候選與其機率。調整溫度，觀察機率分布的變化；也可以查看模型實際收到的完整提示詞。
- **用 LoRA 微調。** 內建四個資料集。訓練時即時顯示 loss 曲線與測試集評估，每隔幾步就能看到回答的變化，訓練結束後可以比較開啟與關閉轉接器時的回答。
- **即時效能面板。** 顯示 CPU、記憶體、GPU 與顯示記憶體的變化曲線，以及每秒產生的 token 數、每步訓練耗時與顯示記憶體峰值。
- **AI 講解助手與操作助手。** 講解助手會結合你電腦上的實測數據，解釋畫面上的內容。操作助手可以替你使用這個應用程式，例如設定合適的模型並測速；每次下載或訓練之前都會先徵得你的同意。
- **安全設計。** 操作助手無法執行 shell 指令，只能使用預設模型，磁碟佔用不超過 10 GB，而且它的每個操作都有紀錄。
- **看清各部分如何配合。** 「系統架構」頁面呈現從 GPU 到視窗的每一層，以及你電腦上的版本和資料夾。每一步還會顯示背後的 Python 程式碼，並且可以在內建命令列中親手完成下載、雜湊驗證、產生和訓練。
- **邊用邊學。** 使用過程中會逐步解鎖各個知識點，內建的使用指南會說明每一個畫面。支援英文、簡體中文與繁體中文，提供淺色與深色主題。

## 螢幕截圖

**親手安裝**：每個元件對應一條由你輸入的指令。應用程式會講解這條指令、拒絕課程範圍以外的操作，並檢查結果。

![在第 0 步親手安裝 PyTorch](assets/screenshots/setup.png)

**系統架構**：從 GPU 到視窗的每一層，以及你電腦上的版本和資料夾。跟隨一個請求，可以看到它依序經過哪些部分。

![系統架構頁面：跟隨一次產生回答](assets/screenshots/architecture.png)

**訓練**：loss 曲線、即時資源用量，以及同一道測試題每隔幾步的回答。

![用 LoRA 訓練模型](assets/screenshots/training.png)

**訓練前後比較**：同一個模型、同一個提示詞，分別關閉與開啟轉接器。

![比較訓練前後的回答](assets/screenshots/compare.png)

**模型清單**：依你的硬體給出推薦，並估算記憶體用量與速度。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/models.png">
  <img src="assets/screenshots/models-light.png" alt="模型清單">
</picture>

## 下載

| 系統 | 安裝檔 | 首次開啟 |
|---|---|---|
| Windows 10 / 11（x64） | [LocalLLMLab-win-x64.exe](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-win-x64.exe) | 若出現「Windows 已保護您的電腦」，選擇 **其他資訊 → 仍要執行**。出現這個提示是因為安裝檔還沒有程式碼簽章，Windows 不認得發行者。 |
| macOS 14+（Apple 晶片） | [LocalLLMLab-mac-arm64.dmg](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-mac-arm64.dmg) | 把應用程式拖到「應用程式」資料夾。若 macOS 阻擋開啟，前往 **系統設定 → 隱私權與安全性**，點選 **強制打開**。 |
| Linux（x64） | [LocalLLMLab-linux-x86_64.AppImage](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-linux-x86_64.AppImage) | 為檔案加上執行權限，然後開啟。 |

安裝檔約 130 MB。首次啟動時，你可以一步步親手安裝，或一鍵安裝適合你硬體的 Python 與 PyTorch（0.3 到 3 GB），下載大約需要 2 到 5 分鐘。安裝檔目前還沒有程式碼簽章，所以第一次開啟時系統會請你確認。

<details>
<summary>macOS 提示應用程式「已損毀」</summary>

從網路下載的未簽章應用程式可能會出現這個提示。在終端機中執行一次下面的指令，然後重新開啟應用程式：

```bash
xattr -cr "/Applications/Local LLM Lab.app"
```

</details>

### 開始之前：新增 DeepSeek API key

講解助手與操作助手使用 DeepSeek API。請在 [platform.deepseek.com](https://platform.deepseek.com) 建立一個 key，然後貼到 **設定 → AI 助手** 中。key 會加密儲存在你的電腦上，只會傳送給 DeepSeek。除了這兩個助手，應用程式的其他功能都不需要 key。

## 系統需求

| | 最低需求 | 建議配置 |
|---|---|---|
| 記憶體 | 8 GB | 16 GB |
| 可用磁碟空間 | 3 GB | 8 GB（使用 NVIDIA 顯示卡時） |
| GPU | 非必要 | NVIDIA RTX 20 系列以上，或任何 Apple 晶片 Mac |

## 運作方式

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.png">
  <img src="assets/architecture.png" alt="架構圖：桌面應用程式與同一台電腦上的本機 Python 引擎溝通；引擎在你的硬體上執行 PyTorch、讀寫模型檔案，並執行呼叫 DeepSeek API 的 LangGraph 智慧代理">
</picture>

應用程式會啟動一個本地 Python 引擎，由它完成實際的工作：偵測硬體、下載與載入模型、產生文字、LoRA 訓練以及即時監控。兩個助手是以 LangGraph 建構的，只能透過一組固定的工具執行操作；任何會變更你電腦的工具，都會先暫停並等待你的確認。

## 模型與資料集

| 模型 | 大小 | 授權 |
|---|---|---|
| [SmolLM2 135M Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) | 0.27 GB | Apache-2.0 |
| [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) | 0.99 GB | Apache-2.0 |
| [Qwen2.5 1.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) | 3.09 GB | Apache-2.0 |

| 資料集 | 模型會學到什麼 | 來源 |
|---|---|---|
| 尤達說話方式 | 尤達的倒裝語序 | [dvgodoy/yoda_sentences](https://huggingface.co/datasets/dvgodoy/yoda_sentences)（Apache-2.0） |
| 文言文翻譯 | 把現代漢語翻譯成文言文 | [xmj2002/Chinese_modern_classical](https://huggingface.co/datasets/xmj2002/Chinese_modern_classical)（Apache-2.0） |
| 三點式回答（英文、中文） | 以恰好三點回答問題 | 本專案使用 DeepSeek 產生，並經過規則檢查篩選 |

## 隱私

模型完全在你的電腦上執行。應用程式只在兩種情況下連網：從 Hugging Face 下載模型；以及在你使用兩個助手時，把你的訊息與應用程式的測量數據傳送給 DeepSeek。你的檔案不會被上傳。

## 解除安裝

安裝過程裝的所有東西（Python、PyTorch、各種函式庫、模型、你訓練的轉接器和記錄檔）都在同一個資料夾裡，也就是實驗室資料夾。它的位置顯示在 **設定 → 儲存空間** 中，解除安裝前先看一下。

1. 解除安裝應用程式。Windows：**設定 → 應用程式 → 已安裝的應用程式 → Local LLM Lab → 解除安裝**。macOS：把應用程式從「應用程式」拖到垃圾桶。Linux：刪除 AppImage 檔案。
2. 刪除實驗室資料夾和應用程式的設定資料夾（裡面是設定和加密儲存的 DeepSeek key）：

| 系統 | 實驗室資料夾（預設） | 設定資料夾 |
|---|---|---|
| Windows | `%LOCALAPPDATA%\LocalLLMLab` | `%APPDATA%\Local LLM Lab` |
| macOS | `~/Library/Application Support/LocalLLMLab` | `~/Library/Application Support/Local LLM Lab` |
| Linux | `~/.local/share/local-llm-lab` | `~/.config/Local LLM Lab` |

3. 如果你用的是逐步安裝，第一步會為你的使用者帳戶安裝 uv 這個常用工具（在 `~/.local/bin`，並加入 PATH）。一鍵安裝用的是應用程式內建的 uv。可以保留 uv，也可以依照 [uv 的解除安裝說明](https://docs.astral.sh/uv/getting-started/installation/#uninstallation) 刪除。

<details>
<summary>用 v0.2.0 或更早的版本安裝過？</summary>

這些版本還會在 `~/.local/bin` 留下一個 `python3.12` 捷徑，在 Windows 上還會留下一筆登錄檔項目。逐步安裝還會把 Python 和 uv 的下載快取放在 uv 自己的資料夾裡。請在解除安裝 uv 之前執行下面的指令刪除它們。如果你在其他專案裡也用 uv，請略過前兩行。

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

## 參考文獻

1. Song, Q., Liu, R., Lin, W., et al. (2025). *A Systematic Evaluation of On-Device LLMs: Quantization, Performance, and Resources.* [arXiv:2505.15030](https://arxiv.org/abs/2505.15030)  
   研究在一般硬體上，模型大小、每個權重的位元數與記憶體和速度之間的取捨；我們據此為每台電腦推薦模型。
2. Debenedetti, E., Zhang, J., Balunović, M., et al. (2024). *AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents.* [arXiv:2406.13352](https://arxiv.org/abs/2406.13352)  
   評估使用工具的智慧代理受到的攻擊與防禦；我們對助手做的有無安全防護紅隊測試，也是這類比較。
3. Ruan, Y., Dong, H., Wang, A., et al. (2023). *Identifying the Risks of LM Agents with an LM-Emulated Sandbox.* [arXiv:2309.15817](https://arxiv.org/abs/2309.15817)  
   用模擬的工具測試智慧代理的危險操作；和我們無防護對照組的做法一樣：它的 shell 工具只記錄、不執行。
4. Hu, E. J., Shen, Y., Wallis, P., et al. (2021). *LoRA: Low-Rank Adaptation of Large Language Models.* [arXiv:2106.09685](https://arxiv.org/abs/2106.09685)  
   應用程式使用的微調方法。
5. Ben Allal, L., Lozhkov, A., Bakouch, E., et al. (2025). *SmolLM2: When Smol Goes Big — Data-Centric Training of a Small Language Model.* [arXiv:2502.02737](https://arxiv.org/abs/2502.02737)  
   SmolLM2 模型。
6. Qwen Team: Yang, A., Yang, B., Zhang, B., et al. (2024). *Qwen2.5 Technical Report.* [arXiv:2412.15115](https://arxiv.org/abs/2412.15115)  
   Qwen2.5 模型。

## 授權

[MIT](LICENSE)。模型與資料集依各自的授權條款發布，見上表。

<sub>Built with the help of AI coding tools.</sub>
