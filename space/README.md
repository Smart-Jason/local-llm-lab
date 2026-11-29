---
title: Local LLM Lab
emoji: 🔬
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
license: mit
short_description: Run, inspect and fine-tune a small language model
---

# Local LLM Lab: online demo

The same app as the [desktop version](https://github.com/Smart-Jason/local-llm-lab), running on a shared cloud CPU.

- Download, verify and load a small model, then watch it pick each word and see what else it considered.
- Fine-tune it with LoRA for a few dozen steps and compare its answers before and after.
- Ask the **Assistant** to do it for you: it plans the steps, calls the app's tools one at a time, and asks for your approval before anything that changes the machine.

The demo offers only the two smallest models, shorter training runs and a limited number of agent messages, and it is shared by everyone who opens it. For your own GPU, larger models and setting everything up by hand, use the desktop app.

Source: https://github.com/Smart-Jason/local-llm-lab (MIT)
