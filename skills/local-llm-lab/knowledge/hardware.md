---
title: CPU, GPU, CUDA and Apple Silicon
keywords: cpu, gpu, cuda, nvidia, driver, apple silicon, mps, metal, threads, cores, laptop
---

# CPU, GPU, CUDA and Apple Silicon

- A **CPU** has a few powerful cores and does a few dozen multiplications at once.
- A **GPU** has thousands of small cores built for doing the same math on lots of numbers at once, which is exactly what a language model is.
- **CUDA** is NVIDIA's toolkit that lets PyTorch use the GPU. The PyTorch build must match the GPU generation and the driver: RTX 50-series needs CUDA 12.8 or newer, which needs a recent driver.
- **Apple Silicon** Macs share one memory pool between CPU and GPU (**unified memory**), used through **MPS** (Metal).
- Without a usable GPU, everything still works on the CPU. The models are small enough.
