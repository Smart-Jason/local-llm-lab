---
title: Memory: why the model takes the space it does
keywords: memory, ram, vram, gpu memory, bytes per parameter, bf16, fp32, float32, bfloat16, precision, weights size, runtime
---

# Memory: why the model takes the space it does

Memory for weights is roughly **parameters × bytes per parameter**.

- The files store bf16 (2 bytes per number).
- On a GPU (or Apple Silicon) the app keeps bf16/fp16, so a 0.5B model needs about 1 GB.
- On a CPU it converts to fp32 (4 bytes) because most laptop CPUs are faster and more accurate in fp32. The same model then needs about 2 GB of RAM.
- On top of the weights there's **runtime** memory: the CUDA context, working buffers, and the attention cache.
- Training with LoRA needs more again for activations and the optimizer state of the small adapter. Plan for about 1.5–2× the run memory.

VRAM is the GPU's own memory. If a model doesn't fit there, it can't run on that GPU.
