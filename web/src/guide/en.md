## The window

| | Page | Use it to |
|---|---|---|
| :models: | **Models** | Compare the models and pick one |
| :run: | **Run** | Download a model and chat with it |
| :train: | **Train** | Fine-tune a model on a dataset |
| :assistant: | **Assistant** | Have an AI agent do a task for you |
| :datasets: | **Datasets** | Browse the training data |
| :architecture: | **Architecture** | See how all the parts fit together |
| :guide: | **Guide** | Open this page |
| :progress: | **Learning progress** | Review the concepts you've learned |
| :sun: :language: :settings: | | Theme, language, **Settings** |

Run and Train unlock once you open a model. The **title bar** shows the loaded model; click it to return to that model. The **status bar** shows live CPU, RAM, GPU and VRAM, and :folder: **Data folder** opens your files.

## Set up (Step 0)

The first launch prepares your computer. Choose how:

| Mode | What happens |
|---|---|
| :hand: **Step by step** {{accent:Recommended}} | You type six commands yourself: uv, Python 3.12, an environment, PyTorch, the libraries, and a first calculation. |
| :auto: **Automatic** | The app runs the same steps for you. |

In step-by-step mode, each step shows the command for your computer with [[Copy]]. Type or paste it into the console and press Enter, or run it in your own terminal from the folder shown and then select [[:check: Check]]. The app checks the result itself before [[!Next step]] opens, and a step that is already done on this computer is marked as done.

The console only runs uv, the environment's Python and the official uv installer. Administrator rights, other commands, other download sources and paths outside the install folder are refused, and the reason is shown.

## Pick a model

| Fit here | Meaning |
|---|---|
| {{accent:Best fit}} | Recommended for this computer |
| {{neutral:Works}} | Runs well; smaller and faster |
| {{warn:Slow here}} | Fits, but training is slow |
| {{bad:Too big here}} | Not enough memory to train |

Click a row to see its memory needs and why it is or isn't recommended. Speeds marked **~** are estimates. Then choose [[!:play: Run]] or [[:trend: Train]], or double-click the row.

## Run a model

| Step | What to do |
|---|---|
| :download: **Download** | [[:hand: By hand]] gives you the `hf download` command to type; [[:auto: Do it for me]] downloads for you. The Hugging Face source is linked under the title. |
| :verify: **Verify** | [[:verify: Verify files]] checks every file against its published hash. **Hash a file yourself** repeats it with your system's own tool. |
| :gauge: **Load** | [[!:play: Load model]]. [[:gauge: Measure speed]] replaces the estimate with a real number. |
| :run: **Inference lab** | [[Try it]], type a prompt, then [[!:play: Generate]]. |

In the Inference lab:

- **Click any token** to see the 10 candidates the model considered, with probabilities.
- **Temperature**: 0 always picks the top token; higher is more varied.
- **Max tokens**: the longest answer allowed.
- **What the model actually sees**: your prompt inside the model's chat template.

Under the steps:

- :code: **The code behind this**: the Python the engine runs, with your values filled in.
- :hand: **Run it outside the app**: the same generation as `examples/generate.py`, typed in a console.

## Train a model

| Step | What to do |
|---|---|
| :train: **Model** | [[!:play: Prepare model]] downloads, verifies and loads it. |
| :datasets: **Dataset** | Pick a dataset, then [[Use this dataset]]. SmolLM2 is English only. |
| :train: **Train** | Adjust the settings if you like, then [[!:play: Start training]]. |
| :compare: **Compare** | Ask the same question before and after training. |

| Setting | Effect | Default |
|---|---|---|
| **Steps** | Number of updates | 100 |
| **Learning rate** | Size of each update; too high erases what the model knew | 2e-4 |
| **LoRA rank** | How much the adapter can learn | 8 |
| **Batch size** | Examples per step; larger is steadier but uses more memory | 8 |

While training:

- **Loss chart**: faint line = each step, solid line = trend, dots = test examples the model never trains on. Both should fall.
- **Watch it learn**: one test question, answered every few steps.
- [[:stop: Stop]] ends early and keeps what was learned.

Below the settings, :code: **The code behind this** shows the LoRA setup and training loop, and :hand: **Train from a script** runs the same training with `examples/train_lora.py`.

On **Compare**, **Before** is the original model, **After** adds your adapter, and **Reference** is the dataset's answer. The table shows test loss and perplexity; the three-bullet datasets also count answers with exactly three bullets.

## Live numbers

| Tile | What to look for |
|---|---|
| **CPU** | High without a GPU, or while preparing data |
| **RAM** | Rises when a model loads into system memory |
| **GPU** | Near 100% means the GPU is doing the work |
| **VRAM** | Jumps on load, rises again during training |
| **Speed** | Tokens per second while generating |

> Test loss rising while training loss falls means the model is memorizing. Use fewer steps or a lower learning rate.

## Tutor

- :explain: **What just happened**: a note after each step, with your numbers. **Why it matters** expands it.
- :tutor: **Ask the tutor**: ask about anything on screen. Needs a DeepSeek API key.

## Assistant

- Type a goal, or pick a suggestion.
- Before any download or training run, it asks: [[!:check: Approve]] or [[Decline]].
- :log: **Tool log**: every action and what the guardrails decided.
- :guarded: **Guarded** is the normal mode. :unguarded: **Unguarded (simulation)** shows an agent without guardrails; nothing it does actually runs.

## Datasets

Select a dataset to see its source, license and compatible models. Switch between **Train** and **Test** to browse rows. The grey text in each prompt is the instruction added to every example.

## Architecture

:architecture: **Architecture** shows every layer the lab runs on, from the hardware up to this window, with the installed versions and where each part lives on disk. Select a box to see what it does, then [[:folder: Open folder]]. **Follow** a request (generating a reply, training, downloading, asking an agent) to number its path through the layers.

## Learning progress

:award: **Concept learned** appears when you do something new. Click :progress: in the rail to open the **Learning journal**.

## Settings

| Section | |
|---|---|
| **Appearance** | Light, dark, or match the system |
| **Language** | English, 简体中文, 繁體中文 |
| **AI agents** | Add or remove your DeepSeek API key, stored encrypted on this computer |
| **Storage** | Where everything is saved; [[:folder: Open folder]] |

## Reference results

With the default settings, you should see numbers close to these:

| Model | Dataset | Test perplexity | Exactly 3 bullets |
|---|---|---|---|
| SmolLM2 135M | Yoda speech | 10.5 → 2.5 | |
| Qwen2.5 0.5B | Classical Chinese | 8.0 → 5.2 | |
| Qwen2.5 0.5B | Three bullets (EN) | 30.1 → 15.6 | 0/12 → 10/12 |
| Qwen2.5 0.5B | Three bullets (ZH) | 31.4 → 14.1 | 0/12 → 11/12 |

Example: :models: **Models** → SmolLM2 135M → [[:trend: Train]] → [[!:play: Prepare model]] → *Yoda speech* → [[!:play: Start training]] → :compare: **Compare**.

## Troubleshooting

| Problem | Fix |
|---|---|
| Out of memory while training | Batch size 4, or a smaller model |
| Everything is slow | Check **Fit here**; on a CPU, use SmolLM2 135M |
| Status bar says **Engine offline** | Restart the app |
| The console refuses a command | Read the reason below it. The command shown above it is always accepted |
| `uv` or `hf` is not found | Finish the earlier step first; in Step 0, uv comes from step 1 |
| API key rejected | Re-enter it in **Settings → AI agents** |
| Anything else | [[:folder: Open folder]] in **Settings → Storage** and send the team the latest log |

## Uninstall

1. Note the lab folder shown in **Settings → Storage**. It holds everything setup installed: Python, PyTorch, models, adapters and logs.
2. Uninstall the app, then delete that folder.
3. If you used step-by-step setup, uv stays installed as a regular tool for your account. Keep it or remove it.

The README on GitHub lists the settings folder for each system and extra cleanup for installs made with v0.2.0 or earlier.
