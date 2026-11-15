---
title: What's inside a model download
keywords: files, safetensors, config.json, tokenizer, weights, download, folder
---

# What's inside a model download

A model is a folder of files.

- `model.safetensors`: the weights, i.e. the numbers learned in training. It is almost the whole size. "safetensors" is a format that can only hold numbers, so loading it can't run hidden code (unlike older pickle files).
- `config.json`: the blueprint: number of layers, how many numbers per token (hidden size), attention heads, vocabulary size, maximum context.
- `tokenizer.json`, `vocab.json`, `merges.txt`: how text is cut into tokens and mapped to IDs.
- `generation_config.json`: default sampling settings and the end-of-turn token.
- Other JSON files (training results) are notes from the authors and aren't needed to run.

The app pins an exact commit, so everyone downloads the same bytes, and checks every file's hash.
