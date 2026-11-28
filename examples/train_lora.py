"""Teach a small model a new style with LoRA, then compare its answers before and after.

    python examples/train_lora.py
    python examples/train_lora.py --dataset wenyan --model Qwen/Qwen2.5-0.5B-Instruct --steps 150

Datasets are the app's presets in datasets/presets/<name>/ (yoda, wenyan, bullets, bullets-zh);
--datasets points somewhere else, such as the copy that ships with the app.
This is a minimal version of what the app runs in the Train view, without the UI.
"""
import argparse
import json
import math
import os
import random
import time
from pathlib import Path

import torch
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer, get_cosine_schedule_with_warmup

p = argparse.ArgumentParser()
p.add_argument("--model", default="HuggingFaceTB/SmolLM2-135M-Instruct", help="Hugging Face id or local folder")
p.add_argument("--dataset", default="yoda")
p.add_argument("--steps", type=int, default=100)
p.add_argument("--batch-size", type=int, default=8)
p.add_argument("--lr", type=float, default=2e-4)
p.add_argument("--rank", type=int, default=8)
# The app sets LLL_DATASETS_DIR in its console; from a clone of the repo, the presets sit next to this folder.
default_datasets = os.environ.get("LLL_DATASETS_DIR") or str(Path(__file__).resolve().parents[1] / "datasets" / "presets")
p.add_argument("--datasets", default=default_datasets, help="folder that holds the preset datasets")
p.add_argument("--out", default=None, help="where to save the adapter (default: runs/manual-<dataset>)")
args = p.parse_args()

root = Path(args.datasets) / args.dataset
read = lambda name: [json.loads(l) for l in (root / name).read_text(encoding="utf-8").splitlines() if l.strip()]
train, test = read("train.jsonl"), read("test.jsonl")[:40]

device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
torch.manual_seed(0)
random.seed(0)
tok = AutoTokenizer.from_pretrained(args.model)
pad_id = tok.pad_token_id if tok.pad_token_id is not None else tok.eos_token_id
model = AutoModelForCausalLM.from_pretrained(args.model, dtype=torch.float32).to(device)


def encode(row):
    """Token ids for prompt + answer. Labels are -100 on the prompt, so only the answer is learned."""
    user = [{"role": "user", "content": row["prompt"]}]
    prompt_ids = tok.apply_chat_template(user, add_generation_prompt=True, tokenize=True, return_dict=True)["input_ids"]
    full = tok.apply_chat_template(user + [{"role": "assistant", "content": row["response"]}], tokenize=True, return_dict=True)["input_ids"]
    return full, [-100] * len(prompt_ids) + full[len(prompt_ids):]


def batch(rows):
    enc = [encode(r) for r in rows]
    width = max(len(i) for i, _ in enc)
    ids = torch.full((len(enc), width), pad_id)
    labels = torch.full((len(enc), width), -100)
    mask = torch.zeros((len(enc), width), dtype=torch.long)
    for n, (i, l) in enumerate(enc):
        ids[n, : len(i)], labels[n, : len(l)], mask[n, : len(i)] = torch.tensor(i), torch.tensor(l), 1
    return ids.to(device), mask.to(device), labels.to(device)


@torch.no_grad()
def test_loss():
    model.eval()
    losses = []
    for i in range(0, len(test), 8):
        ids, mask, labels = batch(test[i : i + 8])
        losses.append(model(input_ids=ids, attention_mask=mask, labels=labels).loss.item())
    model.train()
    return sum(losses) / len(losses)


@torch.no_grad()
def answer(prompt):
    model.eval()
    ids = tok.apply_chat_template([{"role": "user", "content": prompt}], add_generation_prompt=True, return_tensors="pt", return_dict=True).to(device)
    out = model.generate(**ids, max_new_tokens=60, do_sample=False, pad_token_id=pad_id)
    model.train()
    return tok.decode(out[0, ids["input_ids"].shape[1] :], skip_special_tokens=True).strip()


sample = test[0]["prompt"]
before_answer = answer(sample)

# LoRA: freeze the model and add small trainable matrices to the attention projections.
model = get_peft_model(model, LoraConfig(r=args.rank, lora_alpha=2 * args.rank, lora_dropout=0.05, target_modules=["q_proj", "k_proj", "v_proj", "o_proj"], task_type="CAUSAL_LM"))
trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
total = sum(p.numel() for p in model.parameters())
print(f"Device: {device} | trainable parameters: {trainable:,} of {total:,} ({trainable / total:.2%})")

before = test_loss()
print(f"Test loss before training: {before:.3f} (perplexity {math.exp(before):.1f})")

opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=args.lr)
sched = get_cosine_schedule_with_warmup(opt, num_warmup_steps=max(1, args.steps // 10), num_training_steps=args.steps)
model.train()
start = time.perf_counter()
for step in range(1, args.steps + 1):
    ids, mask, labels = batch(random.sample(train, args.batch_size))
    loss = model(input_ids=ids, attention_mask=mask, labels=labels).loss
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
    opt.step()
    sched.step()
    opt.zero_grad()
    if step % 10 == 0 or step == 1:
        print(f"step {step:>4}/{args.steps}  loss {loss.item():.3f}  ({time.perf_counter() - start:.0f} s)")

after = test_loss()
print(f"Test loss after training:  {after:.3f} (perplexity {math.exp(after):.1f})")

out_dir = Path(args.out) if args.out else Path("runs") / f"manual-{args.dataset}"
model.save_pretrained(out_dir)  # only the LoRA weights: a few MB
print(f"Adapter saved to {out_dir}\n")
print(f"Prompt:    {sample}\nBefore:    {before_answer}\nAfter:     {answer(sample)}\nReference: {test[0]['response']}")
