---
title: Loss and perplexity
keywords: loss, perplexity, training loss, test loss, eval, overfitting, cross entropy, learning curve
---

# Loss and perplexity

- **Loss** (cross-entropy) measures how surprised the model is by the correct next token, averaged over the answer tokens. Lower is better.
- **Perplexity** = e^loss: roughly how many tokens the model is torn between at each step. Going from 10 to 2.5 means it went from "unsure among ~10" to "almost sure".
- **Training loss** is measured on the batch being learned from, so it's noisy. The chart shows a smoothed line.
- **Test loss** is measured on held-out examples the model never trains on. If training loss keeps falling but test loss rises, the model is memorizing (**overfitting**).
- Only answer tokens count. The prompt is masked out, because we teach the model how to answer, not how to ask.
