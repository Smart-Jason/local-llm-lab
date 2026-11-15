"""Run a small language model locally and watch it choose each token.

    python examples/generate.py
    python examples/generate.py --model Qwen/Qwen2.5-0.5B-Instruct --prompt "Why is the sky blue?"

The first run downloads the model from Hugging Face (~270 MB for the default).
This is the same loop the app runs in the Run view, without the UI.
"""
import argparse
import time

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

p = argparse.ArgumentParser()
p.add_argument("--model", default="HuggingFaceTB/SmolLM2-135M-Instruct", help="Hugging Face id or local folder")
p.add_argument("--prompt", default="Give me one tip for learning to code.")
p.add_argument("--max-new-tokens", type=int, default=60)
p.add_argument("--temperature", type=float, default=0.7)
p.add_argument("--top", type=int, default=3, help="how many candidate tokens to show per step")
args = p.parse_args()

device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
dtype = torch.float32 if device == "cpu" else torch.float16
print(f"Device: {device}")

tok = AutoTokenizer.from_pretrained(args.model)
model = AutoModelForCausalLM.from_pretrained(args.model, dtype=dtype).to(device).eval()

# 1. Turn the chat into token ids, using the model's own chat template.
ids = tok.apply_chat_template([{"role": "user", "content": args.prompt}], add_generation_prompt=True, return_tensors="pt", return_dict=True)["input_ids"].to(device)
print(f"Prompt: {ids.shape[1]} tokens\n")

past, out, start = None, [], time.perf_counter()
with torch.no_grad():
    for step in range(args.max_new_tokens):
        # 2. One forward pass. The KV cache (past) means only the newest token is processed.
        res = model(input_ids=ids if past is None else ids[:, -1:], past_key_values=past, use_cache=True)
        past = res.past_key_values
        logits = res.logits[0, -1].float()

        # 3. Logits -> probabilities, then sample the next token.
        probs = torch.softmax(logits / max(args.temperature, 1e-5), dim=-1)
        nxt = torch.multinomial(probs, 1) if args.temperature > 0 else probs.argmax().view(1)
        top = torch.topk(probs, args.top)
        cands = "  ".join(f"{tok.decode(int(i))!r} {float(v):.0%}" for v, i in zip(top.values, top.indices))
        print(f"{step + 1:>3}  chose {tok.decode(int(nxt))!r:<14} candidates: {cands}")

        if int(nxt) == tok.eos_token_id:
            break
        out.append(int(nxt))
        ids = torch.cat([ids, nxt.view(1, 1)], dim=1)

secs = time.perf_counter() - start
print(f"\nAnswer: {tok.decode(out, skip_special_tokens=True)}")
print(f"{len(out)} tokens in {secs:.1f} s = {len(out) / secs:.1f} tokens/s")
