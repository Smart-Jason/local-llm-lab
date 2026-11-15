---
title: Training settings: steps, learning rate, rank, batch
keywords: steps, learning rate, lr, batch size, epoch, warmup, cosine, gradient clipping, settings
---

# Training settings: steps, learning rate, rank, batch

- **Steps**: how many times the model looks at a batch and adjusts. 100 steps × 8 examples ≈ 1.3 passes (**epochs**) over a 600-example dataset.
- **Learning rate**: size of each adjustment. It warms up over the first 10% of steps, then decays smoothly (cosine). Too high can make the model forget what it knew.
- **Batch size**: examples per step. Bigger is steadier but uses more memory.
- **Gradient clipping** (1.0) caps any single adjustment, so one odd example can't derail training.
- "Watch it learn" answers the same held-out prompt at each checkpoint with greedy decoding, so any change comes from training alone.
