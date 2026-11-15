// Preset models and the rule that recommends one for the user's hardware.
// The same list is used on every OS; only the recommendation changes.

export type ModelId = "smollm2-135m" | "qwen2.5-0.5b" | "qwen2.5-1.5b";

export interface ModelPreset {
  id: ModelId;
  displayName: string;
  repo: string;
  /** Pinned commit so every user downloads exactly the same files. */
  revision: string;
  params: number;
  sizeBytes: number;
  languages: "en" | "multi";
  license: string;
}

export const MODELS: ModelPreset[] = [
  {
    id: "smollm2-135m",
    displayName: "SmolLM2 135M",
    repo: "HuggingFaceTB/SmolLM2-135M-Instruct",
    revision: "12fd25f77366fa6b3b4b768ec3050bf629380bac",
    params: 135e6,
    sizeBytes: 0.27e9,
    languages: "en",
    license: "Apache-2.0",
  },
  {
    id: "qwen2.5-0.5b",
    displayName: "Qwen2.5 0.5B",
    repo: "Qwen/Qwen2.5-0.5B-Instruct",
    revision: "7ae557604adf67be50417f59c2c2f167def9a775",
    params: 494e6,
    sizeBytes: 0.99e9,
    languages: "multi",
    license: "Apache-2.0",
  },
  {
    id: "qwen2.5-1.5b",
    displayName: "Qwen2.5 1.5B",
    repo: "Qwen/Qwen2.5-1.5B-Instruct",
    revision: "989aa7980e4cf806f80c7fef2b1adb7bc71aa306",
    params: 1.54e9,
    sizeBytes: 3.09e9,
    languages: "multi",
    license: "Apache-2.0",
  },
];

export interface Device {
  kind: "cuda" | "mps" | "cpu";
  /** Memory the model can use, in GB: VRAM for CUDA, total RAM for MPS and CPU. */
  memoryGB: number;
  cpuThreads: number;
}

export type Verdict = "best" | "ok" | "slow" | "too-big";

export interface Assessment {
  model: ModelPreset;
  verdict: Verdict;
  /** Memory needed to run, and to train with LoRA, in GB. */
  runGB: number;
  trainGB: number;
  /** Memory we're willing to use on this device (leaves room for the OS and other apps). */
  usableGB: number;
  /** Rough estimates until the on-device benchmark replaces them. */
  estTokensPerSec: number;
  estTrainMinutes: number;
  /** Locale key explaining the verdict. */
  reasonKey: string;
}

const GB = 1e9;

/** bytes per parameter: fp32 on CPU, fp16/bf16 on GPU and Apple Silicon */
function bytesPerParam(d: Device) {
  return d.kind === "cpu" ? 4 : 2;
}

/**
 * Rough throughput model used only before the benchmark runs.
 * Each new token reads every weight once (memory-bandwidth bound), plus a fixed
 * per-token overhead from Python and kernel launches that dominates for tiny models.
 */
function estimateSpeed(m: ModelPreset, d: Device) {
  // Calibrated on a 24-thread laptop CPU (135M: 53 tok/s, 0.5B: 26 tok/s in fp32) and an
  // RTX 5070 Ti laptop GPU (135M: 44 tok/s, overhead-bound). Fewer CPU threads ≈ less bandwidth.
  const modelGB = (m.params * bytesPerParam(d)) / GB;
  const effectiveGBs = d.kind === "cuda" ? 200 : d.kind === "mps" ? 60 : Math.min(75, 3 * d.cpuThreads);
  const overheadSec = d.kind === "cuda" ? 0.02 : d.kind === "mps" ? 0.025 : 0.015;
  return Math.max(1, Math.round(1 / (modelGB / effectiveGBs + overheadSec)));
}

/** Seconds per training token = fixed overhead + a part that grows with model size. */
export function trainSecondsPerToken(m: ModelPreset, d: Device) {
  // Measured with LoRA rank 8, batch 8: 24-thread laptop CPU (135M: 550 tok/s, 0.5B: 240 tok/s)
  // and RTX 5070 Ti laptop GPU (135M: ~4,500 tok/s, 0.5B: ~4,200 tok/s). Fewer CPU threads → slower.
  const mParams = m.params / 1e6;
  if (d.kind === "cuda") return (0.2 + 0.0001 * mParams) / 1000;
  if (d.kind === "mps") return (0.6 + 0.002 * mParams) / 1000;
  const threadFactor = Math.max(1, 24 / Math.max(2, d.cpuThreads));
  return ((0.94 + 0.00654 * mParams) * threadFactor) / 1000;
}

function estimateTrainMinutes(m: ModelPreset, d: Device, steps = 100) {
  // ~450 tokens per step (batch 8 × ~55 tokens), plus ~20% for the periodic evaluations.
  const seconds = steps * 450 * trainSecondsPerToken(m, d) * 1.2;
  return Math.max(1, Math.round(seconds / 60));
}

export function assessModels(d: Device): Assessment[] {
  const usable = d.memoryGB * (d.kind === "cpu" ? 0.6 : 0.85);
  const rows = MODELS.map((m): Assessment => {
    const runGB = (m.params * bytesPerParam(d)) / GB + 0.3;
    const trainGB = runGB * 1.8;
    const estTokensPerSec = estimateSpeed(m, d);
    const estTrainMinutes = estimateTrainMinutes(m, d);
    let verdict: Verdict = "ok";
    let reasonKey = "reason.ok";
    if (trainGB > usable) {
      verdict = "too-big";
      reasonKey = "reason.tooBig";
    } else if (estTrainMinutes > 15 || estTokensPerSec < 8) {
      verdict = "slow";
      reasonKey = "reason.slow";
    }
    return { model: m, verdict, runGB, trainGB, usableGB: usable, estTokensPerSec, estTrainMinutes, reasonKey };
  });

  // Best fit = the largest model that is neither too big nor too slow.
  const best = [...rows].reverse().find((r) => r.verdict === "ok") ?? rows[0];
  best.verdict = "best";
  best.reasonKey = `reason.best.${best.model.id}`;
  for (const r of rows) {
    if (r !== best && r.verdict === "ok") {
      r.reasonKey = r.model.params < best.model.params ? "reason.smallerFaster" : "reason.ok";
    }
  }
  return rows;
}
