---
title: The attention (KV) cache
keywords: kv cache, attention cache, key value, prefill, context, cache size
---

# The attention (KV) cache

To produce each new token, the model looks back at every earlier token using **attention**. Recomputing everything each step would be slow, so it saves each token's attention **keys** and **values** in a cache.

- The cache grows by a fixed amount per token: layers × KV heads × head size × 2 (keys and values) × bytes.
- That's why long conversations use more memory, and why the first token is slower: the whole prompt has to be processed first (**prefill**). After that, each step only processes the one new token.
- The Inference lab reports the cache size after each answer.
