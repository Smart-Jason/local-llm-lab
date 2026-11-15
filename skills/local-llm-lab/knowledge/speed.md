---
title: Speed: tokens per second and time to first token
keywords: speed, tokens per second, tok/s, latency, ttft, first token, slow, fast, benchmark, overhead
---

# Speed: tokens per second and time to first token

- **Time to first token (TTFT)** includes reading the whole prompt (prefill), so it grows with prompt length.
- **Tokens per second** is the speed after that. Each new token reads every weight once, so bigger models are slower: generation is limited by memory bandwidth.
- Tiny models on a GPU are limited by **fixed per-token overhead** (Python, launching many small GPU operations), about 20 ms per token here. That's why a 135M model can be no faster on a GPU than on a fast CPU.
- The "Measure speed" button runs a fixed, greedy benchmark so numbers are comparable between models and machines. Home then shows the measured value instead of the estimate.
