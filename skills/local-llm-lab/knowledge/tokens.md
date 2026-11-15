---
title: Tokens and the tokenizer
keywords: token, tokenizer, vocabulary, vocab, subword, chinese, word piece, BPE
---

# Tokens and the tokenizer

Models don't read letters or words. They read **tokens**: pieces of text from a fixed vocabulary.

- Common English words are usually one token, and many start with a space (" Paris"). Rare words are split into pieces.
- Chinese characters are often one or two tokens each. Qwen's vocabulary (151,936 tokens) covers Chinese well. SmolLM2's (49,152) is mostly English, which is one reason it answers in English.
- Your message is wrapped in a **chat template** with special tokens like `<|im_start|>` that mark who is speaking. The model only ever sees this list of token IDs ("What the model actually sees" in the Inference lab).
- Speed and memory are measured in tokens, not characters.
