---
title: Temperature
keywords: temperature, randomness, creative, deterministic, sampling, sharpen, flatten
---

# Temperature

Temperature divides the scores before softmax.

- **Below 1** sharpens the distribution: the top choice dominates and answers get predictable.
- **Above 1** flattens it: unlikely tokens get a real chance, so answers are more varied and more error-prone.
- **0** means greedy: always the top token.

Temperature doesn't make the model smarter. It only changes how it picks from what it already predicted. Try the "What if the temperature were…" slider in the inspector to watch the bars change.
