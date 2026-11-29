// Simulated backend for the browser preview and the hosted demo. Numbers are realistic, not real.
import { MODELS, type ModelId } from "@shared/presets";
import type { Benchmarks, DatasetInfo, GenEvent, GenRequest, Job, ModelStatus, RegisterResult, StackInfo, Telemetry, TrainConfig, TrainRun } from "./api";
import { mockSystem } from "./mock";
import { mockState } from "./mockShared";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const state: Record<string, { downloaded: boolean; verified: boolean }> = {};
let loaded: ModelId | null = null;
const bench: Benchmarks = {};
let busy = 0; // 0..1, raises fake CPU/GPU load while "working"

export async function listModels(): Promise<ModelStatus[]> {
  return MODELS.map((m) => ({ id: m.id, downloaded: !!state[m.id]?.downloaded, verified: !!state[m.id]?.verified, loaded: loaded === m.id, bytes: m.sizeBytes }));
}

export async function benchmarks(): Promise<Benchmarks> {
  return { ...bench };
}

const FILES: Record<ModelId, [string, number][]> = {
  "smollm2-135m": [["config.json", 861], ["generation_config.json", 132], ["merges.txt", 466391], ["model.safetensors", 269060552], ["special_tokens_map.json", 655], ["tokenizer.json", 2104556], ["tokenizer_config.json", 3764], ["vocab.json", 800662]],
  "qwen2.5-0.5b": [["config.json", 659], ["generation_config.json", 242], ["merges.txt", 1671853], ["model.safetensors", 988097824], ["tokenizer.json", 7031645], ["tokenizer_config.json", 7305], ["vocab.json", 2776833]],
  "qwen2.5-1.5b": [["config.json", 660], ["generation_config.json", 242], ["merges.txt", 1671853], ["model.safetensors", 3087467144], ["tokenizer.json", 7031645], ["tokenizer_config.json", 7305], ["vocab.json", 2776833]],
};
const ARCH: Record<ModelId, { params: number; layers: number; hidden: number; heads: number; kv: number; vocab: number; ctx: number }> = {
  "smollm2-135m": { params: 134515008, layers: 30, hidden: 576, heads: 9, kv: 3, vocab: 49152, ctx: 8192 },
  "qwen2.5-0.5b": { params: 494032768, layers: 24, hidden: 896, heads: 14, kv: 2, vocab: 151936, ctx: 32768 },
  "qwen2.5-1.5b": { params: 1543714304, layers: 28, hidden: 1536, heads: 12, kv: 2, vocab: 151936, ctx: 32768 },
};

const hex = (n: number) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");

export async function runJob<T>(kind: string, id: ModelId, onUpdate: (j: Job<T>) => void): Promise<Job<T>> {
  const files = FILES[id];
  const total = files.reduce((a, f) => a + f[1], 0);
  const job: Job<T> = { id: hex(8), kind, state: "running", done: 0, total, detail: "", result: null, error: null, seconds: 0 };
  const steps = kind === "download" ? 20 : kind === "verify" ? 8 : kind === "load" ? 6 : 10;
  busy = 1;
  for (let i = 1; i <= steps; i++) {
    await sleep(kind === "download" ? 250 : 200);
    job.done = (total * i) / steps;
    job.seconds = (i * (kind === "download" ? 250 : 200)) / 1000;
    job.detail = kind === "verify" ? files[Math.min(files.length - 1, Math.floor((i / steps) * files.length))][0] : kind === "load" ? ["tokenizer", "weights", "device"][Math.min(2, Math.floor((i / steps) * 3))] : kind;
    onUpdate({ ...job });
  }
  busy = 0;
  const a = ARCH[id];
  const gpu = mockSystem.kind === "cuda";
  const bpp = mockSystem.kind === "cpu" ? 4 : 2;
  if (kind === "download") {
    state[id] = { downloaded: true, verified: false };
    job.result = { files: files.map(([name, size]) => ({ name, size })), totalBytes: total, seconds: job.seconds, path: `C:\\Users\\you\\AppData\\Local\\LocalLLMLab\\models\\${id}` } as T;
  } else if (kind === "verify") {
    state[id] = { downloaded: true, verified: true };
    job.result = { ok: true, files: files.map(([name, size]) => { const h = name.endsWith(".safetensors") ? hex(64) : hex(40); if (name.endsWith(".safetensors")) mockState.lastWeightsHash = h; return { name, size, algo: name.endsWith(".safetensors") ? "sha256" : "git-sha1", expected: h, actual: h, match: true }; }) } as T;
  } else if (kind === "load") {
    loaded = id;
    const weightBytes = a.params * bpp;
    job.result = {
      id, device: mockSystem.kind, dtype: gpu ? "bfloat16" : mockSystem.kind === "mps" ? "float16" : "float32", bytesPerParam: bpp, params: a.params, weightBytes, fileBytes: total,
      layers: a.layers, hiddenSize: a.hidden, heads: a.heads, kvHeads: a.kv, vocabSize: a.vocab, contextLength: a.ctx,
      seconds: { tokenizer: 0.3, readWeights: 0.8, toDevice: 0.2 }, ramDeltaBytes: gpu ? 2.2e8 : weightBytes * 1.05,
      ...(gpu ? { vramAllocatedBytes: weightBytes, vramReservedBytes: weightBytes * 1.12, vramTotalBytes: 12.8e9 } : {}),
    } as T;
  } else {
    const speed = { "smollm2-135m": 44, "qwen2.5-0.5b": 38, "qwen2.5-1.5b": 27 }[id];
    bench[id] = { tokensPerSec: speed, ttftMs: 24, device: mockSystem.kind, dtype: "bfloat16" };
    job.result = bench[id] as T;
  }
  job.state = "done";
  onUpdate({ ...job });
  return job;
}

const ANSWER = [" A", " GPU", " (", "Graphics", " Processing", " Unit", ")", " is", " a", " processor", " built", " to", " do", " many", " small", " calculations", " at", " the", " same", " time", ",", " which", " makes", " it", " fast", " for", " graphics", " and", " AI", "."];
const ALTS = [" chip", " component", " device", " specialized", " part", " card", " unit", " type", " kind"];

export function generate(req: GenRequest, onEvent: (e: GenEvent) => void): () => void {
  let stopped = false;
  (async () => {
    const template = ["<|im_start|>", "system", "\n", "You", " are", " a", " helpful", " assistant", ".", "<|im_end|>", "\n", "<|im_start|>", "user", "\n", ...req.prompt.split(/(?=\s)/), "<|im_end|>", "\n", "<|im_start|>", "assistant", "\n"];
    onEvent({ type: "start", promptTokens: template, promptTokenCount: template.length });
    busy = 1;
    await sleep(120);
    // Simulated "before/after LoRA" answers for the two preset datasets.
    let answer = ANSWER;
    const yoda = req.prompt.match(/^Say it like Yoda:\s*(.+?)\.?$/);
    const wen = req.prompt.match(/^翻译成文言文：(.+)$/);
    const trained = run?.status === "done" && req.adapter !== false;
    if (yoda) {
      const w = yoda[1].split(" ");
      answer = (trained ? `${w.slice(-2).join(" ")}, ${w.slice(0, -2).join(" ").replace(/^./, (c) => c.toLowerCase())}. Hrmmm.` : `${yoda[1]}.`).split(/(?= )/);
    } else if (wen) {
      answer = (trained ? "晨起读书。" : "彼日之晨，辄读书焉。").split("");
    }
    const n = Math.min(req.maxNewTokens, answer.length);
    let i = 0;
    for (; i < n && !stopped; i++) {
      const word = answer[i];
      const base = [3.2 - Math.random(), 2.1, 1.6, 1.1, 0.7, 0.4, 0.1, -0.2, -0.5, -0.9];
      const names = [word, ...ALTS.filter((a) => a !== word).sort(() => Math.random() - 0.5)].slice(0, 10);
      const t = Math.max(0.05, req.temperature || 1);
      const ex = base.map((l) => Math.exp(l / t));
      const sum = ex.reduce((x, y) => x + y, 0) * 1.15; // the other ~150k tokens share the rest
      const top = names.map((text, k) => ({ id: 1000 + k, text, prob: ex[k] / sum, logit: base[k] }));
      onEvent({ type: "token", index: i, id: 1000, text: word, raw: word, prob: top[0].prob, special: false, top, ms: 22 + Math.random() * 8 });
      await sleep(45);
    }
    onEvent({ type: "token", index: i, id: 2, text: "", raw: "<|im_end|>", prob: 0.97, special: true, top: [{ id: 2, text: "<|im_end|>", prob: 0.97, logit: 9 }, { id: 3, text: "\n", prob: 0.02, logit: 5 }], ms: 23 });
    busy = 0;
    onEvent({ type: "done", text: answer.slice(0, i).join(""), stats: { promptTokens: template.length, newTokens: i + 1, ttftMs: 121, tokensPerSec: 41.8, totalMs: 120 + i * 45, kvCacheBytes: (template.length + i) * 46080, vramPeakBytes: 3.1e8 } });
  })();
  return () => {
    stopped = true;
  };
}

export function telemetry(cb: (t: Telemetry) => void): () => void {
  const gpu = mockSystem.kind === "cuda";
  const id = setInterval(() => {
    const vram = 0.6 + (loaded ? (MODELS.find((m) => m.id === loaded)!.params * 2) / 1e9 : 0);
    cb({
      timestamp: Date.now() / 1000,
      cpu_percent: 6 + Math.random() * 6 + busy * 30,
      ram_used_gb: 14.2 + Math.random() * 0.2 + (loaded && !gpu ? 2 : 0),
      ram_total_gb: mockSystem.ramGB,
      process_ram_gb: 0.4,
      gpu: gpu ? { name: mockSystem.deviceName, util_percent: Math.random() * 4 + busy * 60, vram_used_gb: vram, vram_total_gb: mockSystem.memoryGB, temperature_c: 44 + busy * 12 } : null,
    });
  }, 1000);
  return () => clearInterval(id);
}

// --- training (simulated) ---------------------------------------------------------

const DATASETS: DatasetInfo[] = [
  {
    id: "yoda", name: { en: "Yoda speech", "zh-CN": "尤达说话方式（英文）", "zh-TW": "尤達說話方式（英文）" }, language: "en", source: "dvgodoy/yoda_sentences", revision: "demo", license: "Apache-2.0", url: "https://huggingface.co/datasets/dvgodoy/yoda_sentences",
    instruction: "Say it like Yoda: ", description: "Plain English sentences rewritten in Yoda's word order.", trainRows: 660, testRows: 60,
    examples: [
      { prompt: "Say it like Yoda: The night shift men rate extra pay.", response: "Extra pay, the night shift men rate. Hrmmm." },
      { prompt: "Say it like Yoda: The sink is the thing in which we pile dishes.", response: "The thing in which we pile dishes, the sink is." },
      { prompt: "Say it like Yoda: Ripe pears are fit for a queen's table.", response: "Fit for a queen's table, ripe pears are." },
    ],
  },
  {
    id: "wenyan", name: { en: "Classical Chinese", "zh-CN": "文言文翻译", "zh-TW": "文言文翻譯" }, language: "zh", source: "xmj2002/Chinese_modern_classical", revision: "demo", license: "Apache-2.0", url: "https://huggingface.co/datasets/xmj2002/Chinese_modern_classical",
    instruction: "翻译成文言文：", description: "Modern Chinese sentences paired with the classical Chinese originals.", trainRows: 600, testRows: 60,
    examples: [
      { prompt: "翻译成文言文：到了姚苌逝世，其子姚兴继位之后，又曾派人敦请。", response: "及苌卒，子兴袭位，复遣敦请。" },
      { prompt: "翻译成文言文：开皇四年正月初一，出现日蚀。", response: "四年春正月甲子朔，日有蚀之。" },
      { prompt: "翻译成文言文：一再的赐予无穷无尽，恭奉祭祀之礼。", response: "申锡无疆，祗承享祀。" },
    ],
  },
];

export async function datasets(): Promise<DatasetInfo[]> {
  return DATASETS;
}

/** The demo build only ships a few example rows of each dataset, so both splits show those. */
export async function datasetRows(id: string, _split: "train" | "test", offset: number, limit: number) {
  const rows = DATASETS.find((d) => d.id === id)?.examples ?? [];
  return { total: rows.length, offset, rows: rows.slice(offset, offset + limit) };
}

let run: TrainRun | null = null;
let trainStop = false;

export async function startTraining(cfg: TrainConfig): Promise<TrainRun> {
  const ds = DATASETS.find((d) => d.id === cfg.datasetId)!;
  trainStop = false;
  const yoda = ds.id === "yoda";
  const samples = yoda
    ? ["The night shift men rate extra pay.", "The night shift men rate extra pay, they rate.", "Extra pay, the night shift men rate, they do.", "Extra pay, the night shift men rate.", "Extra pay, the night shift men rate. Hrmmm.", "Extra pay, the night shift men rate. Hrmmm."]
    : ["到了姚苌之死，其子姚兴继位之后，又曾遣人敦请。", "及姚苌薨，兴继位，又遣使敦请。", "及姚苌薨，其子兴继位，又遣使敦请。", "及姚苌薨，其子兴继之，又遣使敦请。", "及苌卒，子兴继之，复遣敦请。", "及苌卒，子兴袭位，复遣敦请。"];
  const modelId = (loaded ?? "qwen2.5-0.5b") as ModelId;
  // LoRA on q, k, v and o in every layer: two thin matrices per projection, rank r each.
  const a = ARCH[modelId];
  const kvDim = (a.hidden / a.heads) * a.kv;
  const trainable = cfg.rank * (6 * a.hidden + 2 * kvDim) * a.layers;
  run = {
    id: "demo-run", modelId, config: cfg, status: "preparing", phase: "tokenizing", steps: [], stepCount: 0,
    evals: [], samples: [], samplePrompt: ds.examples[0].prompt, sampleReference: ds.examples[0].response,
    trainableParams: trainable, totalParams: a.params + trainable, adapterBytes: 0, adapterPath: "", trainRows: ds.trainRows, device: mockSystem.kind, error: null, started: Date.now() / 1000, finished: null,
  };
  const r = run;
  (async () => {
    await sleep(600);
    r.phase = "baseline";
    r.evals.push({ step: 0, loss: 2.35, perplexity: 10.5 });
    r.samples.push({ step: 0, text: samples[0] });
    await sleep(400);
    r.status = "running";
    r.phase = "training";
    busy = 1;
    const every = Math.max(5, Math.floor(cfg.steps / 5));
    for (let s = 1; s <= cfg.steps; s++) {
      if (trainStop) {
        r.status = "stopped";
        break;
      }
      await sleep(70);
      const loss = 0.75 + 1.8 * Math.exp(-s / (cfg.steps / 3)) + (Math.random() - 0.5) * 0.35;
      r.steps.push({ step: s, loss: Number(loss.toFixed(3)), lr: cfg.learningRate * Math.min(1, s / (cfg.steps / 10)), ms: 120 + Math.random() * 20, tokensPerSec: 3800 + Math.random() * 600, gradNorm: 0.8, epoch: (s * cfg.batchSize) / ds.trainRows, vramPeakBytes: 1.6e9 });
      r.stepCount = r.steps.length;
      if (s % every === 0 || s === cfg.steps) {
        const l = 0.75 + 1.6 * Math.exp(-s / (cfg.steps / 3));
        r.evals.push({ step: s, loss: Number(l.toFixed(3)), perplexity: Number(Math.exp(l).toFixed(2)) });
        r.samples.push({ step: s, text: samples[Math.min(samples.length - 1, Math.round((s / cfg.steps) * 5))] });
      }
    }
    busy = 0;
    r.evals.push({ step: r.steps.length, loss: 0.92, perplexity: 2.51, final: true });
    r.adapterBytes = 4356953;
    r.adapterPath = "C:\Users\you\AppData\Local\LocalLLMLab\runs\demo-run\adapter";
    if (r.status !== "stopped") r.status = "done";
    r.phase = "done";
    r.finished = Date.now() / 1000;
  })();
  return { ...r };
}

export async function trainState(since: number): Promise<TrainRun | null> {
  if (!run) return null;
  return { ...run, steps: run.steps.slice(since), evals: [...run.evals], samples: [...run.samples] };
}

export async function stopTraining(): Promise<void> {
  trainStop = true;
}


export async function registerModel(id: ModelId): Promise<RegisterResult> {
  await sleep(600);
  const files = FILES[id].map(([name, size]) => ({ name, size }));
  const complete = mockState.handDownloaded.has(id);
  if (complete) state[id] = { downloaded: true, verified: false };
  return { complete, missing: complete ? [] : files.map((f) => f.name), wrongSize: [], files, totalBytes: files.reduce((a, f) => a + f.size, 0), path: `C:\\Users\\you\\AppData\\Local\\LocalLLMLab\\models\\${id}` };
}

export async function stack(): Promise<StackInfo> {
  await sleep(300);
  const base = "C:\\Users\\you\\AppData\\Local\\LocalLLMLab";
  return {
    hardware: { os: "Windows", cpuName: mockSystem.cpuName, cpuThreads: mockSystem.cpuThreads, ramGB: mockSystem.ramGB, kind: mockSystem.kind, deviceName: mockSystem.deviceName, memoryGB: mockSystem.memoryGB, cudaVersion: mockSystem.kind === "cuda" ? "13.0" : null },
    python: { version: "3.12.16", executable: `${base}\\runtime\\.venv\\Scripts\\python.exe`, base: "C:\\Users\\you\\AppData\\Roaming\\uv\\python\\cpython-3.12.16-windows-x86_64-none" },
    environment: { path: `${base}\\runtime\\.venv` },
    packages: { torch: mockSystem.kind === "cuda" ? "2.14.1+cu130" : "2.14.1+cpu", transformers: "5.23.0", peft: "0.21.3", accelerate: "1.15.0", safetensors: "0.8.0", tokenizers: "0.23.3", "huggingface-hub": "2.4.0", fastapi: "0.162.7", uvicorn: "0.54.0", psutil: "7.2.2", langgraph: "1.2.22", "langchain-openai": "1.8.0" },
    folders: { data: base, models: `${base}\\models`, datasets: "C:\\Program Files\\Local LLM Lab\\resources\\datasets\\presets", runs: `${base}\\runs`, hfHome: `${base}\\models\\hf`, engine: "C:\\Program Files\\Local LLM Lab\\resources\\backend\\local_llm_lab", packages: `${base}\\runtime\\.venv\\Lib\\site-packages` },
    loaded,
  };
}
