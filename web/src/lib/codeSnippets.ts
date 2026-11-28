// The Python the engine runs for each step, condensed, with this session's real values filled in.
// Kept in line with backend/local_llm_lab/{models,generate,trainer}.py.

const py = (s: string) => s.replace(/\\/g, "\\\\");

export function loadCode(o: { folder: string; device: string; dtype: string }) {
  return [
    "import torch",
    "from transformers import AutoModelForCausalLM, AutoTokenizer",
    "",
    `folder = "${py(o.folder)}"`,
    "tokenizer = AutoTokenizer.from_pretrained(folder)  # tokenizer.json: text <-> token ids",
    `model = AutoModelForCausalLM.from_pretrained(folder, dtype=torch.${o.dtype})  # reads config.json + model.safetensors`,
    `model.to("${o.device}")  # copies every weight into ${o.device === "cpu" ? "RAM for the CPU" : o.device === "mps" ? "the Apple GPU's memory" : "the GPU's memory (VRAM)"}`,
    "model.eval()",
  ].join("\n");
}

export function generateCode(o: { prompt: string; temperature: number; maxTokens: number; device: string }) {
  const pick =
    o.temperature > 0
      ? [`        probs = torch.softmax(logits / ${o.temperature}, dim=-1)  # temperature ${o.temperature} reshapes the odds`, "        next_id = torch.multinomial(probs, 1)  # draw one token by its probability"]
      : ["        probs = torch.softmax(logits, dim=-1)", "        next_id = probs.argmax(dim=-1, keepdim=True)  # temperature 0: always the most likely token"];
  return [
    `messages = [{"role": "user", "content": ${JSON.stringify(o.prompt.slice(0, 120))}}]`,
    `ids = tokenizer.apply_chat_template(messages, add_generation_prompt=True, return_tensors="pt").to("${o.device}")`,
    "",
    "past, new_ids = None, []",
    "with torch.no_grad():",
    `    for _ in range(${o.maxTokens}):`,
    "        out = model(input_ids=ids if past is None else next_id[None], past_key_values=past, use_cache=True)",
    "        past = out.past_key_values  # KV cache: earlier tokens are not processed again",
    "        logits = out.logits[0, -1].float()  # one score per word in the vocabulary",
    ...pick,
    "        if next_id.item() == tokenizer.eos_token_id:",
    "            break",
    "        new_ids.append(next_id.item())",
    "",
    "print(tokenizer.decode(new_ids))",
  ].join("\n");
}

export function trainCode(o: { dataset: string; steps: number; lr: number; rank: number; batch: number }) {
  return [
    "import torch",
    "from peft import LoraConfig, get_peft_model",
    "",
    `config = LoraConfig(r=${o.rank}, lora_alpha=${o.rank * 2}, lora_dropout=0.05,`,
    '                    target_modules=["q_proj", "k_proj", "v_proj", "o_proj"], task_type="CAUSAL_LM")',
    "model = get_peft_model(model, config)  # freezes the model, adds small trainable matrices to attention",
    "",
    `optimizer = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=${o.lr})`,
    `for step in range(${o.steps}):`,
    `    ids, mask, labels = next_batch("${o.dataset}", size=${o.batch})  # labels are -100 on the prompt`,
    "    loss = model(input_ids=ids, attention_mask=mask, labels=labels).loss  # how wrong the answer tokens are",
    "    loss.backward()  # gradients flow only into the LoRA matrices",
    "    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)",
    "    optimizer.step(); optimizer.zero_grad()",
    "",
    'model.save_pretrained("runs/<run id>/adapter")  # a few MB: just the LoRA weights',
  ].join("\n");
}
