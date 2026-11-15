---
title: LoRA: training a tiny add-on instead of the whole model
keywords: lora, adapter, fine-tune, finetune, rank, trainable parameters, peft, low rank
---

# LoRA: training a tiny add-on instead of the whole model

Full fine-tuning would update every weight: too slow and memory-hungry for a laptop.

**LoRA** freezes all original weights and adds a pair of small matrices (A: d×r, B: r×d) next to some layers (here: the attention projections q, k, v, o). Only those are trained.

- **Rank r** (4, 8, 16) sets their size. Rank 8 trains about 0.2–0.7% of the parameters here.
- B starts at zero, so at step 0 the model behaves exactly like the original.
- The result is a small **adapter** file (a few MB). The original model file never changes, which is why the Compare step can switch the adapter off and on.
- LoRA is great at teaching style or format (Yoda word order, classical Chinese), and much weaker at teaching new facts.
