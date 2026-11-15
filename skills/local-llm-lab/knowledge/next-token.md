---
title: How the next token is chosen
keywords: logits, softmax, probability, sampling, greedy, top-k, next token, candidates, inspector
---

# How the next token is chosen

At every step the model outputs a score (**logit**) for every token in its vocabulary. **Softmax** turns the scores into probabilities that add up to 100%.

- **Greedy** decoding (temperature 0) always takes the most likely token: same prompt, same answer.
- **Sampling** draws a token at random according to the probabilities, so answers vary.
- The Inference lab's inspector shows the top 10 candidates for any token. Underlined tokens were picked with under 20% probability: the dice decided.
- The chosen token is appended and the process repeats, one token at a time, until the model emits its end-of-turn token or hits the limit.
