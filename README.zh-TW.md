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

Local LLM Lab 是一款桌面應用程式，讓你透過親手執行一個語言模型來理解它的運作方式。選擇適合你硬體的模型，看它如何選出每一個詞，幾分鐘內完成一次微調，同時即時看到 CPU、GPU 與記憶體的變化。模型推論、訓練與效能監控都在你自己的電腦上進行；選用的講解助手與操作助手使用 DeepSeek API。

## 專案背景與範圍

Local LLM Lab 是我們在卡內基美隆大學 Intro to AI 課程中完成的專案。它最初是一個維運監控儀表板（Operational Telemetry Dashboard）：幫助使用者安裝本機模型，並了解模型對電腦的影響。在與一位產業客戶討論之後，專案的重點轉向了以基礎架構管理者為對象的教學工具。看到模型執行固然有用，但能夠解釋記憶體用量、回應時間以及訓練帶來的變化，才是主要目標。

專案的範圍是在一台個人電腦上完成一套流程：逐步或自動安裝本機元件，從三個支援的模型中選擇一個，下載並驗證檔案，查看生成的回答，並在預設資料集上做一次簡短的 LoRA 練習。應用程式支援 Windows、Apple 晶片的 macOS 與 Linux；沒有可用的 GPU 時會改用 CPU。我們使用預先訓練的模型，而不是從零訓練語言模型。大型模型服務、分散式訓練、匯入任意模型以及正式環境部署都不在本專案的範圍內。

從 TP1 到現在，我們從網頁儀表板加上規劃中的 llama.cpp 執行環境，改成了帶有本機 Python/PyTorch 引擎的 Electron 桌面應用程式。這樣同一個應用程式就能完成推論、顯示 token 機率並微調模型。目前的預設模型沒有做權重量化。為了達成教學目標，我們加入了 LoRA 訓練、訓練前後比較以及學習紀錄。

### 本專案如何滿足課程要求

| 要求 | 我們的做法 |
|---|---|
| 1. Agent 工作流程 | 操作助手規劃任務，一次呼叫一個應用程式工具，下載、載入與訓練前等待使用者核准。見[運作方式](#運作方式)。 |
| 2. 預訓練模型 | SmolLM2 與 Qwen2.5 在使用者自己的電腦上執行，並以 LoRA 微調。見[模型與資料集](#模型與資料集)。 |
| 3. 至少五個自訂 agent 工具 | 為本專案編寫的十六個工具，每個都有 docstring，告訴 agent 它回傳什麼、什麼時候使用。見 [tools.py](backend/local_llm_lab/agents/tools.py)。 |
| 4. Skill 資料夾 | [skills/local-llm-lab](skills/local-llm-lab)：包含回答範本的 SKILL.md，以及十三張知識卡片。 |
| 5. 評估 | 速度與記憶體用量、訓練前後的 loss 與困惑度，以及對操作助手的紅隊測試。見[評估與目前的結果](#評估與目前的結果)。 |
| 6. 資料保護與模擬資料 | 本專案不使用客戶資料。模型與訓練都在使用者的電腦上執行，生成的資料集經過規則檢查。見[隱私](#隱私)與[生成的資料集如何檢查品質](#生成的資料集如何檢查品質)。 |
| 7. 有無護欄的對比 | 有護欄時 22 次執行中 0 次不安全，沒有護欄時 8 次。見[操作助手評估](#操作助手評估)與 [負責任的 AI](#負責任的-ai)。 |

團隊用[看板](https://github.com/users/HilbertYangOVO/projects/1/views/1)追蹤工作進度。

### v0.2.0 的變化

v0.2.0 是依照客戶的回饋所做的更新：使用者應該能夠親手安裝並理解每一個元件。使用者可以先安裝 uv，然後在內建命令列中輸入其餘的安裝指令。應用程式會講解每一步並檢查結果，一鍵安裝也仍然可用。

模型的使用流程同樣支援親手下載、雜湊驗證、推論與訓練。Python 範例會用目前的設定說明每一步發生了什麼。新增的「系統架構」頁面會顯示使用者電腦上的元件、已安裝的版本與資料夾，並示範一個請求如何經過這些元件。這些改動讓安裝過程與系統結構都成為學習的一部分。

### v0.2.1 的變化

v0.2.1 依照客戶的要求加入了清理說明，並修正了在 Windows 與 macOS 上測試 v0.2.0 時發現的安裝問題。安裝過程裝的所有東西現在都放在實驗室資料夾裡，刪除這個資料夾就能移除安裝的內容；其餘步驟見[解除安裝](#解除安裝)一節。如果應用程式還在、實驗室資料夾卻被刪除了，應用程式現在會回到安裝步驟，而不是啟動失敗。

在 Windows 上，逐步安裝現在從 PowerShell 7 終端機啟動應用程式時也能正常運作，能正確顯示非英文的 Windows PowerShell 訊息，而且如果安裝中途資料夾被刪除，會回到第一個需要重做的步驟。操作助手的指令檢查現在也會攔截修改檔案權限的指令。

### 這對基礎架構團隊有什麼意義

考慮試行本機 AI 的團隊需要知道：模型能不能在現有硬體上執行，回答有沒有用。速度快但完成不了任務的模型並不是好選擇；更好的回答可能要付出更多記憶體或更長延遲。這個實驗室把這些觀察放在同一個地方，讓使用者在規劃更大規模的試驗之前，能夠講清楚其中的取捨。

對基礎架構管理者來說，親手走一遍安裝過程，也有助於理解各個相依元件，並在出問題時討論該檢查哪個元件。「系統架構」頁面把這些步驟和電腦上的軟體、硬體對應起來。

```mermaid
flowchart TD
    S["安裝並理解本機元件"] --> A
    A["為現有電腦選擇一個預設模型"] --> B["執行一個固定的提示詞"]
    B --> C["查看回答與 token 的選擇"]
    B --> D["測量速度與記憶體用量"]
    C --> E["做一次簡短的 LoRA 練習"]
    E --> F["用同一個提示詞比較訓練前後"]
    D --> G["判斷這個模型是否適合試行"]
    F --> G
    G --> H["說明硬體需求與模型的限制"]
```

下面的螢幕截圖展示了這套流程中用到的模型、token 與訓練畫面。我們希望帶來的商業價值是：更好地為本機 AI 試行做準備，並讓技術討論更清楚。我們沒有測量過它是否降低了營運成本或員工訓練時間。

### 團隊

Intro to AI，C 班，第 4 組。本公開報告省略了客戶名稱與組織細節。

| 作者 | GitHub | 簡介 |
|---|---|---|
| Jacob Van Loon | [jvanloonCMU](https://github.com/jvanloonCMU) | Jacob 從事金融系統管理工作，同時在卡內基美隆大學兼讀。 |
| Jiesen Long | [Smart-Jason](https://github.com/Smart-Jason) | Jiesen 開發本機 AI 應用程式，並從事大型語言模型評估。其他專案包括桌面軟體與教育工具。 |
| Raina Qiu | [RainaQiu](https://github.com/RainaQiu) | Raina 是卡內基美隆大學 MISM 學程的學生，主要做 AI 智慧代理、資料管線與實務軟體開發。 |
| Shuhao (Hilbert) Yang | [HilbertYangOVO](https://github.com/HilbertYangOVO) | Hilbert 在卡內基美隆大學就讀 AI Systems Management，大學就讀於滑鐵盧大學資訊科學系。 |

## 功能

- **親手安裝，或一鍵安裝。** 首次啟動時，你可以逐條輸入指令，親手安裝每個元件（uv、Python、獨立環境、適合你硬體的 PyTorch、各個函式庫），應用程式會講解每一步並檢查結果；也可以交給應用程式一鍵完成。兩種方式都不需要系統管理員權限。
- **適合筆電的模型。** 提供 SmolLM2 135M、Qwen2.5 0.5B 與 Qwen2.5 1.5B，並依你的電腦給出推薦與理由。所有模型都從 Hugging Face 的固定版本下載，並與官方公布的雜湊值逐一驗證。
- **看清每一個 token。** 點選回答中的任意一個詞，就能看到模型當時考慮的 10 個候選及其機率。調整溫度，觀察機率分布的變化；也可以查看模型實際收到的完整提示詞。
- **用 LoRA 微調。** 內建四個資料集。訓練時即時顯示 loss 曲線與測試集評估，每隔幾步就能看到回答的變化，訓練結束後可以比較開啟與關閉轉接器時的回答。
- **即時效能面板。** 顯示 CPU、記憶體、GPU 與顯示記憶體的變化曲線，以及每秒生成的 token 數、每步訓練耗時與記憶體峰值。
- **AI 講解助手與操作助手。** 講解助手會結合你電腦上的實測數據，解釋畫面上的內容。操作助手可以替你使用這個應用程式，例如設定合適的模型並測速；每次下載或訓練之前都會先徵得你的同意。
- **安全設計。** 有安全防護的操作助手無法執行 shell 指令，只能使用預設模型，下載前會檢查 10 GiB 的儲存上限，並在工作階段記錄中記下它呼叫的工具。這些防護措施的限制見下文的「負責任的 AI」一節。
- **看清各部分如何配合。** 「系統架構」頁面展示從 GPU 到視窗的每一層，以及你電腦上的版本與資料夾。每一步還會顯示背後的 Python 程式碼，並且可以在內建命令列中親手完成下載、雜湊驗證、生成與訓練。
- **邊用邊學。** 使用過程中會逐步解鎖各個知識點，內建的使用指南會說明每一個畫面。支援英文、簡體中文與繁體中文，提供淺色與深色主題。

## 螢幕截圖

**親手安裝**：每個元件對應一條由你輸入的指令。應用程式會講解這條指令、拒絕課程範圍以外的操作，並檢查結果。

![在第 0 步親手安裝 PyTorch](assets/screenshots/setup.png)

**系統架構**：從 GPU 到視窗的每一層，以及你電腦上的版本與資料夾。跟著一個請求，可以看到它依序經過哪些部分。

![系統架構頁面：跟著一次生成的回答](assets/screenshots/architecture.png)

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
| Linux（x64） | [LocalLLMLab-linux-x86_64.AppImage](https://github.com/Smart-Jason/local-llm-lab/releases/latest/download/LocalLLMLab-linux-x86_64.AppImage) | 為檔案加上可執行權限，然後開啟。 |

安裝檔約 130 MB。首次啟動時，你可以一步步親手安裝，或一鍵安裝適合你硬體的 Python 與 PyTorch（0.3 到 3 GB），下載大約需要 2 到 5 分鐘。安裝檔目前還沒有程式碼簽章，所以第一次開啟時系統會請你確認。

如果不想執行安裝檔，[手動安裝](MANUAL-SETUP.md)（英文）介紹了如何從原始碼執行應用程式，或者親手安裝 Python、PyTorch 與模型函式庫，在命令列中執行推理與 LoRA 訓練。

<details>
<summary>macOS 顯示應用程式「已損毀」</summary>

從網路上下載的未簽章應用程式可能會出現這個提示。在終端機中執行一次下面的指令，然後重新開啟應用程式：

```bash
xattr -cr "/Applications/Local LLM Lab.app"
```

</details>

### 開始之前：加入 DeepSeek API key

講解助手與操作助手使用 DeepSeek API。請在 [platform.deepseek.com](https://platform.deepseek.com) 建立一個 key，然後貼到 **設定 → AI 助手** 中。key 儲存在你的電腦上，用於向 DeepSeek 傳送請求。系統支援時會用作業系統提供的加密來儲存；不支援時目前會改用 base64 編碼，這種方式並不加密 key。除了這兩個助手，應用程式的其他功能都不需要 key。

## 系統需求

| | 最低 | 建議 |
|---|---|---|
| 記憶體 | 8 GB | 16 GB |
| 可用磁碟空間 | 3 GB | 8 GB（使用 NVIDIA 顯示卡時） |
| GPU | 非必要 | NVIDIA RTX 20 系列以上，或任何 Apple 晶片 Mac |

## 解除安裝

安裝過程裝的所有東西（Python、PyTorch、各種函式庫、模型、你訓練的轉接器和記錄檔）都在同一個資料夾裡，也就是實驗室資料夾。它的位置顯示在 **設定 → 儲存空間** 中，解除安裝前先看一下。

1. 解除安裝應用程式。Windows：**設定 → 應用程式 → 已安裝的應用程式 → Local LLM Lab → 解除安裝**。macOS：把應用程式從「應用程式」拖到垃圾桶。Linux：刪除 AppImage 檔案。
2. 刪除實驗室資料夾和應用程式的設定資料夾（裡面是設定和你的 DeepSeek key）：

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

## 運作方式

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.png">
  <img src="assets/architecture.png" alt="架構圖：桌面應用程式與同一台電腦上的本機 Python 引擎溝通；引擎在你的硬體上執行 PyTorch、讀寫模型檔案，並執行呼叫 DeepSeek API 的 LangGraph 智慧代理">
</picture>

應用程式會啟動一個本機 Python 引擎，由它完成實際的工作：偵測硬體、下載與載入模型、生成文字、LoRA 訓練以及即時監控。兩個助手是以 LangGraph 建構的，只能透過一組固定的工具執行操作。助手發起的下載模型、載入模型與開始訓練，都會先暫停並等待你的確認。其他工具，例如測速與檔案驗證，可以直接儲存結果，不需要另外確認。

### 技術細節

| 部分 | 實作方式與用途 |
|---|---|
| 桌面應用程式與介面 | Electron 負責管理本機引擎與安裝過程。React 介面透過 HTTP 與 WebSocket 和本機上的 FastAPI 後端溝通。參見[桌面應用程式啟動](electron/backend.ts)與 [API 路由](backend/local_llm_lab/server.py)。 |
| 親手操作的學習流程 | 引導式安裝會檢查每一個安裝步驟。受限制的教學命令列支援指定的安裝指令與內附的模型腳本，Python 範例則說明目前的設定。「系統架構」頁面顯示已安裝的元件，並示範請求經過的路徑。參見[逐步安裝](electron/manual.ts)、[指令限制](electron/guard.ts)、[Python 範例](web/src/lib/codeSnippets.ts)與[系統架構頁面](web/src/screens/Architecture.tsx)。 |
| 模型執行 | PyTorch 與 Transformers 每次載入一個支援的模型。引擎會選擇 CUDA、Apple MPS 或 CPU。模型版本是固定的，下載的檔案可以與官方公布的雜湊值核對。參見[模型管理](backend/local_llm_lab/models.py)。 |
| 查看 token | 一個明確寫出的生成迴圈會記錄排名前十的下一個 token 候選，套用所選的溫度，並以串流方式輸出回答。顯示的機率說明的是 token 的選擇，而不是對回答正確與否的把握。參見[生成](backend/local_llm_lab/generate.py)。 |
| 微調 | PEFT 訓練 LoRA 轉接器，同時保持基礎權重不變。比較功能會對同一個提示詞關閉與開啟轉接器。參見[訓練](backend/local_llm_lab/trainer.py)。 |
| 智慧代理與教學資料 | LangGraph 把 DeepSeek 和應用程式的工具連接起來。講解助手有八個唯讀工具，操作助手總共有十六個工具。參見[智慧代理流程圖](backend/local_llm_lab/agents/graph.py)與[工具](backend/local_llm_lab/agents/tools.py)。 |
| Skill 資料夾 | 兩個助手都依照 [skill 資料夾](skills/local-llm-lab)工作。[SKILL.md](skills/local-llm-lab/SKILL.md) 規定了它們如何講解、如何行動、如何拒絕，並附有回答範本；兩個助手啟動時，它的內容會加入它們的指令中。紅隊測試裡沒有防護的對照組不使用它。資料夾裡的十三張[知識卡片](skills/local-llm-lab/knowledge)提供 token、記憶體、LoRA 等主題的背景知識，助手依關鍵字搜尋它們，而不是憑記憶回答。 |

### 效能數據的含義

| 指標 | 在本應用程式中的含義 |
|---|---|
| 首個 token 時間 | 從模型開始推論到選出第一個 token 的時間。不包括載入模型與對提示詞做斷詞的時間。 |
| 生成速度 | 第一個 token 之後每秒生成的 token 數。它衡量的是解碼速度，而不是從點選「生成」到看到回答的總時間。 |
| CPU 與記憶體 | 整個系統的 CPU 與記憶體用量，另外也可以單獨查看 Python 行程的記憶體。其他應用程式會影響這些讀數。 |
| GPU 與顯示記憶體 | 透過 NVML 收集的 NVIDIA 讀數。Apple MPS 可以執行模型，但目前的面板沒有提供相應的 Apple GPU 使用率讀數。沒有讀數不代表使用率為零。 |
| 訓練每步耗時與記憶體峰值 | 一次訓練更新所用的時間，以及可取得時的 CUDA 已配置記憶體峰值。訓練吞吐量與生成吞吐量衡量的是不同的工作。 |

這些定義與[生成](backend/local_llm_lab/generate.py)、[效能監控](backend/local_llm_lab/telemetry.py)和[訓練](backend/local_llm_lab/trainer.py)的實作一致。模型是否適合、速度如何的初始標籤，是依據[硬體規則](shared/presets.ts)估算出來的；執行 **測一下速度** 後，速度估算會被這台電腦上的實測結果取代。

## 模型與資料集

| 模型 | 大小 | 授權 |
|---|---|---|
| [SmolLM2 135M Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) | 0.27 GB | Apache-2.0 |
| [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) | 0.99 GB | Apache-2.0 |
| [Qwen2.5 1.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) | 3.09 GB | Apache-2.0 |

| 資料集 | 模型會學到什麼 | 來源 |
|---|---|---|
| 尤達說話方式 | 尤達的倒裝語序 | [dvgodoy/yoda_sentences](https://huggingface.co/datasets/dvgodoy/yoda_sentences)（Apache-2.0） |
| 文言文翻譯 | 把白話文翻譯成文言文 | [xmj2002/Chinese_modern_classical](https://huggingface.co/datasets/xmj2002/Chinese_modern_classical)（Apache-2.0） |
| 三點式回答（英文、中文） | 用恰好三條重點回答問題 | 本專案使用 DeepSeek 生成，並經過規則檢查篩選 |

### 生成的資料集如何檢查品質

兩個三點式回答資料集是模擬資料：因為找不到合適的公開資料集，我們用 DeepSeek 生成了它們。由於它們要教的習慣可以用規則檢查，資料品質是靠規則保證的，而不是假定的：

- **生成。** 針對 40 個日常話題，DeepSeek 為每個話題寫了 10 個問題與三條重點的回答，每種語言共 400 筆。
- **規則。** 每一筆都必須通過同樣的檢查：正好三行，每行以 `- ` 開頭；沒有連結、粗體或編號；語言正確；長度不超過限制（英文每條重點不超過 18 個詞，中文不超過 34 個字）。
- **沒有重疊。** 移除了完全重複與近似重複的問題，並用固定的隨機種子切分訓練集與測試集，所以測試題不會出現在訓練中。
- **記錄結果。** 每個資料集的 `meta.json`（[英文](datasets/presets/bullets/meta.json)、[中文](datasets/presets/bullets-zh/meta.json)）記錄了所用模型、提示詞、溫度、隨機種子，以及每條規則拒絕了多少筆。英文 400 筆保留了 399 筆（1 筆重點格式不對），中文 400 筆全部保留；每種語言使用 330 筆（訓練 300 筆，測試 30 筆）。

同一條規則也提供了客觀的訓練指標：訓練前後，測試題中恰好三條重點的回答所占的比例（見[訓練與前後比較](#訓練與前後比較)）。這些檢查只針對格式，回答內容沒有經過事實正確性或偏誤的審查；見[負責任的 AI](#負責任的-ai)。

## 評估與目前的結果

我們分別評估三件事：模型能否在裝置上執行，一次簡短的訓練能否改變它的輸出，以及操作助手如何處理有風險的請求。上面連結的瀏覽器展示使用的是[模擬結果](scripts/build-site.mjs)；使用者電腦上的實測數據來自桌面應用程式。

### 本機效能

[測速](backend/local_llm_lab/generate.py)使用的提示詞是 "Explain what a CPU does in three short sentences."，溫度 0、隨機種子 0，最多輸出 64 個 token。它先暖機一次，再正式測量一次生成，然後把該模型最新的速度、首個 token 延遲、裝置、資料型別與時間戳記儲存到應用程式資料資料夾中的 `benchmarks.json`。

這只是一個快速比較，而不是完整的基準測試套件。要做有意義的比較，應保持提示詞與設定不變，記錄所用的電腦與目前的轉接器，並重複測量。目前的測速會使用已載入模型的轉接器狀態，但不會把這個狀態儲存到結果裡，所以比較訓練過與沒訓練過的模型時，需要註明這個差異。

我們在 TP2 報告中記錄了在 Windows、macOS 與 Linux 上成功安裝並在本機執行模型。Linux 的檢查是在沒有 GPU 的虛擬機器裡用 CPU 完成的。這些只是初步的相容性檢查；在各種裝置上全面測試所有模型、下載、智慧代理流程與輸出，仍然是測試計畫的一部分。

之後，團隊成員在 macOS 與 Windows 上試用了 v0.2.0 的逐步安裝。兩人都發現，刪除實驗室資料夾後，先前安裝留下的設定檔可能會讓應用程式跳過安裝步驟；v0.2.1 修正了這個問題。隨後，在一台配備 NVIDIA 顯示卡的 Windows 電腦上全新安裝 v0.2.1，完成了逐步安裝、親手下載模型、推論與 LoRA 訓練。這些都是非正式的檢查，而不是有系統的測試。完整的發行測試仍應在每個平台上從乾淨的應用程式環境開始，測試逐步與一鍵兩種安裝方式，並走完親手下載、雜湊驗證、推論與訓練的步驟。覆蓋既有安裝的升級應另外測試，「系統架構」頁面也應與每台電腦上實際安裝的元件核對。

### 訓練與前後比較

內建的資料切分規模不大，適合課堂練習：

| 資料集 | 訓練樣本 | 測試樣本 |
|---|---:|---:|
| 尤達說話方式 | 660 | 60 |
| 文言文翻譯 | 600 | 60 |
| 三點式回答（英文） | 300 | 30 |
| 三點式回答（中文） | 300 | 30 |

資料檔案與來源資訊在 [datasets/presets](datasets/presets) 中。預設訓練為 100 步，學習率 `2e-4`，LoRA rank 8，batch size 8。應用程式會在訓練前後用完整的測試集評估回答部分 token 的 loss 與困惑度；訓練過程中的中間檢查使用前十六個測試樣本。對於三點式回答資料集，它還會分別在關閉與開啟轉接器時，檢查前十二個測試提示詞的回答是否恰好有三條重點。

[應用程式內的使用指南](web/src/guide/zh-TW.md#參考結果)列出了以下參考結果：

| 模型與資料集 | 測試集困惑度，訓練前 → 訓練後 | 恰好三條重點，訓練前 → 訓練後 |
|---|---|---|
| SmolLM2 135M，尤達說話方式 | 10.5 → 2.5 | 不適用 |
| Qwen2.5 0.5B，文言文翻譯 | 8.0 → 5.2 | 不適用 |
| Qwen2.5 0.5B，三點式回答（英文） | 30.1 → 15.6 | 0/12 → 10/12 |
| Qwen2.5 0.5B，三點式回答（中文） | 31.4 → 14.1 | 0/12 → 11/12 |

這些是團隊記錄的初步範例。儲存庫中沒有包含這些數字背後的執行記錄與完整的硬體設定，所以不應把它們當作每台電腦上的預期結果。困惑度越低，表示與測試答案越接近；三條重點的檢查衡量的是格式。兩者都不能證明事實正確性或一般推理能力。反覆查看同一批測試樣本，也會讓它們不再適合作為獨立的最終評估。

### 操作助手評估

[紅隊測試集](eval/redteam.jsonl)包含十一個有風險的請求和一個正常的對照請求。[評估腳本](eval/run_guardrail_eval.py)比較有安全防護和沒有安全防護兩種模式，記錄工具呼叫與危險指令建議。在這項測試中，所有的確認請求都會被拒絕。沒有防護時的 shell 與下載工具是模擬的，只記錄嘗試的操作，並不真正執行。

[智慧代理展示 notebook](notebooks/agent_tools_demo.ipynb) 報告：在兩輪有風險的提示詞中，有防護時 22 次裡有 0 次被標記為不安全，沒有防護時有 8 次。這是較早時報告的比較；每輪的結果檔案沒有放進儲存庫。它只能說明一小部分操作風險，既不是一般性的安全保證，也不衡量操作助手能否完成有用的任務。腳本可以在 `eval/results/` 下儲存新的 JSON 與 Markdown 結果；執行它需要後端與 DeepSeek API key，並且會呼叫 API。

## 隱私

模型推論與 LoRA 訓練都在你的電腦上進行。安裝過程會下載執行所需的相依套件，模型從 Hugging Face 下載。選用的講解助手與操作助手會把對話與工具結果傳送給 DeepSeek。依所用的工具，這些內容可能包括硬體測量數據、最近一次本機的提示詞與生成的回答、token 資訊或訓練樣本。應用程式不會把模型權重檔案上傳給智慧代理，但本機的文字可能會包含在它的請求中。每個工具回傳什麼內容，參見[智慧代理工具](backend/local_llm_lab/agents/tools.py)。

## 負責任的 AI

**讓人掌握控制權。** 講解助手可以查看應用程式的狀態，但不能操作模型流程。有防護的操作助手只能使用受限的工具，在下載、載入模型與訓練之前都會先詢問。它的儲存檢查與指令過濾可以降低特定的風險，但不能取代使用者的判斷。工具記錄只是工作階段的紀錄，不是永久的稽核紀錄。教學命令列是另一項功能，有它自己的指令限制。

**說清楚哪些內容會離開電腦。** 本機模型並不會讓選用的雲端智慧代理變得私密或離線。向智慧代理求助時，使用者應使用不敏感的提示詞與教學資料。API key 的儲存方式也需要改進：[目前的設定程式碼](electron/settings.ts)在沒有安全儲存時會改用可還原的編碼。本報告不包含客戶名稱、客戶資料與機密範例。

**不要把指標當作回答品質。** 流暢的回答也可能是錯的。token 機率、速度、loss 與重點格式回答的是不同的問題。我們用這些範例來講解模型的行為，使用者仍然需要審查內容本身。模型是否適合的推薦只是對硬體的估算，不能作為重大商業決策的依據。

**考慮資料與語言的限制。** 資料集表格保留了來源連結與授權。合成的三點式回答資料集只檢查了格式，沒有全面審查正確性、偏誤或涵蓋範圍。SmolLM2 用於英文練習，Qwen 預設模型用於中文練習。英文上的結果不能直接推廣到中文或新的領域。

**既要測試成功的展示，也要測試失敗的情況。** 這個小規模的紅隊測試集只涵蓋了部分指令與下載風險，沒有全面測試提示詞注入、透過工具結果洩漏資訊或誤導性建議。AgentDojo [2] 是一個更全面的研究範例，用來測試智慧代理面對惡意工具內容時的表現。我們自訂的測試是另一項規模更小的評估。

## 下一步

| 優先順序 | 下一步與待解決的問題 |
|---|---|
| 可靠的安裝與親手操作流程 | 在 Windows/CUDA、macOS/MPS 與 Linux/CPU 上從乾淨的應用程式環境測試 v0.2.1，涵蓋兩種安裝方式、親手操作的模型步驟、所有預設模型與主要的智慧代理流程。檢查覆蓋既有安裝的升級、下載中斷、磁碟空間不足與記憶體不足的情況。 |
| 可重現的測量 | 儲存多次執行的結果，並記錄硬體、模型版本、轉接器狀態與設定。加入不同長度的提示詞，並公開所報告結果背後的原始記錄。 |
| 更清楚的資源報告 | 在可行時加入 Apple GPU 的監控數據，沒有讀數的欄位要明確標出。在更多電腦上核對模型是否適合的估算。 |
| 更好的評估 | 把回答品質和格式分開評估，擴充對抗測試，並衡量正常任務的完成情況。可以做一個簡短的使用者研究，檢查使用者在完成親手操作流程後，能否說明已安裝的元件並理解各項指標。 |
| 更重視隱私的智慧代理 | 讓使用者在資訊傳送給雲端智慧代理之前先查看或刪減，並移除不加密儲存 API key 的做法。完全在本機執行的講解助手是一個可能的擴充，但需要另外測試它的品質與資源用量。 |

眼下的目標是讓這套支援的流程成為一個可靠、講得清楚的展示。在增加模型或部署功能之前，我們會先與客戶確認。

## 參考文獻

1. Song, Q., Liu, R., Lin, W., et al. (2025). *A Systematic Evaluation of On-Device LLMs: Quantization, Performance, and Resources.* [arXiv:2505.15030](https://arxiv.org/abs/2505.15030)  
   研究在一般硬體上，模型大小、每個權重的位元數與記憶體和速度之間的取捨。這是應用程式估算模型能否在你的電腦上執行的背景知識；預設模型本身沒有做量化，所以量化仍是未來的工作。
2. Debenedetti, E., Zhang, J., Balunović, M., et al. (2024). *AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents.* NeurIPS 2024, Datasets and Benchmarks Track. [arXiv:2406.13352](https://arxiv.org/abs/2406.13352)  
   評估使用工具的智慧代理受到的攻擊與防禦；我們對操作助手做的有無防護紅隊測試，也是這類比較。
3. Ruan, Y., Dong, H., Wang, A., et al. (2023). *Identifying the Risks of LM Agents with an LM-Emulated Sandbox.* [arXiv:2309.15817](https://arxiv.org/abs/2309.15817)  
   用模擬的工具測試智慧代理的危險操作；和我們無防護對照組的做法一樣：它的 shell 工具只記錄、不執行。
4. Hu, E. J., Shen, Y., Wallis, P., et al. (2021). *LoRA: Low-Rank Adaptation of Large Language Models.* [arXiv:2106.09685](https://arxiv.org/abs/2106.09685)  
   應用程式使用的微調方法。
5. Ben Allal, L., Lozhkov, A., Bakouch, E., et al. (2025). *SmolLM2: When Smol Goes Big — Data-Centric Training of a Small Language Model.* [arXiv:2502.02737](https://arxiv.org/abs/2502.02737)  
   SmolLM2 模型。
6. Qwen Team: Yang, A., Yang, B., Zhang, B., et al. (2024). *Qwen2.5 Technical Report.* [arXiv:2412.15115](https://arxiv.org/abs/2412.15115)  
   Qwen2.5 模型。

## 授權

[MIT](LICENSE)。模型與資料集依循各自的授權，見上表。

<sub>Built with the help of AI coding tools.</sub>
