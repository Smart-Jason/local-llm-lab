// Talks to the Python backend. With no backend URL (browser preview), uses the simulated backend in mockBackend.ts.
import { useEffect, useRef, useState } from "react";
import type { ModelId } from "@shared/presets";
import { mockSystem } from "./mock";
import * as mockApi from "./mockBackend";

export interface SystemInfo {
  kind: "cuda" | "mps" | "cpu";
  deviceName: string;
  cpuName?: string;
  memoryGB: number;
  ramGB: number;
  cpuThreads: number;
  torchVersion: string;
  cudaVersion?: string | null;
}

export interface Telemetry {
  timestamp: number;
  cpu_percent: number;
  ram_used_gb: number;
  ram_total_gb: number;
  process_ram_gb: number;
  gpu: { name: string; util_percent: number; vram_used_gb: number; vram_total_gb: number; temperature_c: number | null } | null;
}

export interface ModelStatus {
  id: ModelId;
  downloaded: boolean;
  verified: boolean;
  loaded: boolean;
  bytes: number;
  path?: string;
}

export interface Job<T = unknown> {
  id: string;
  kind: string;
  state: "running" | "done" | "error";
  done: number;
  total: number;
  detail: string;
  result: T | null;
  error: string | null;
  seconds: number;
}

export interface FileInfo {
  name: string;
  size: number;
}
export interface DownloadResult {
  files: FileInfo[];
  totalBytes: number;
  seconds: number;
  path: string;
}
export interface VerifyResult {
  ok: boolean;
  files: { name: string; size: number; algo: string; expected: string | null; actual: string; match: boolean }[];
}
export interface LoadInfo {
  id: ModelId;
  device: "cuda" | "mps" | "cpu";
  dtype: string;
  bytesPerParam: number;
  params: number;
  weightBytes: number;
  fileBytes: number;
  layers: number;
  hiddenSize: number;
  heads: number;
  kvHeads: number;
  vocabSize: number;
  contextLength: number;
  seconds: { tokenizer: number; readWeights: number; toDevice: number };
  ramDeltaBytes: number;
  vramAllocatedBytes?: number;
  vramReservedBytes?: number;
  vramTotalBytes?: number;
}
export interface BenchResult {
  tokensPerSec: number;
  ttftMs: number;
  device: string;
  dtype: string;
}
export type Benchmarks = Partial<Record<ModelId, BenchResult>>;

export interface Candidate {
  id: number;
  text: string;
  prob: number;
  logit: number;
}
export interface TokenEvent {
  type: "token";
  index: number;
  id: number;
  text: string;
  raw: string;
  prob: number;
  special: boolean;
  top: Candidate[];
  ms: number;
}
export interface GenStats {
  promptTokens: number;
  newTokens: number;
  ttftMs: number;
  tokensPerSec: number | null;
  totalMs: number;
  kvCacheBytes: number;
  vramPeakBytes?: number;
}
export type GenEvent =
  | { type: "start"; promptTokens: string[]; promptTokenCount: number }
  | TokenEvent
  | { type: "done"; stats: GenStats; text: string }
  | { type: "error"; message: string };

export interface GenRequest {
  prompt: string;
  temperature: number;
  maxNewTokens: number;
  seed?: number | null;
  /** false = run the original model even if a LoRA adapter is attached. */
  adapter?: boolean;
}

export interface DatasetInfo {
  id: string;
  name?: Record<string, string>;
  /** "three-bullets": training success is also measured by format compliance. */
  check?: string;
  quality?: { generated: number; kept: number; rejectedByRule: Record<string, number>; used: number };
  language: "en" | "zh";
  source: string;
  revision: string;
  license: string;
  url: string;
  instruction: string;
  description: string;
  trainRows: number;
  testRows: number;
  examples: { prompt: string; response: string }[];
}

export interface TrainConfig {
  datasetId: string;
  steps: number;
  learningRate: number;
  rank: number;
  batchSize: number;
}

export interface TrainStep {
  step: number;
  loss: number;
  lr: number;
  ms: number;
  tokensPerSec: number;
  gradNorm: number;
  epoch: number;
  vramPeakBytes?: number;
}

export interface TrainRun {
  id: string;
  modelId: ModelId;
  config: TrainConfig;
  status: "preparing" | "running" | "done" | "stopped" | "error";
  phase: string;
  steps: TrainStep[];
  stepCount: number;
  evals: { step: number; loss: number; perplexity: number; final?: boolean }[];
  samples: { step: number; text: string }[];
  samplePrompt: string;
  sampleReference: string;
  trainableParams: number;
  totalParams: number;
  adapterBytes: number;
  adapterPath: string;
  trainRows: number;
  device: string;
  formatEval?: { n: number; before: number; after: number; examples: { prompt: string; before: string; after: string }[] } | null;
  error: string | null;
  started: number;
  finished: number | null;
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
  return r.json();
}

export function getSystem(url: string): Promise<SystemInfo> {
  return url ? json(`${url}/api/system`) : Promise.resolve({ ...mockSystem });
}

/** Result of adopting files downloaded by hand: complete when every published file is on disk at its size. */
export interface RegisterResult {
  complete: boolean;
  missing: string[];
  wrongSize: string[];
  files: (FileInfo & { sha256?: string | null; gitSha1?: string | null })[];
  totalBytes: number;
  path: string;
}

export function registerModel(url: string, id: ModelId): Promise<RegisterResult> {
  return url ? json(`${url}/api/models/${id}/register`, { method: "POST" }) : mockApi.registerModel(id);
}

/** The layers under the lab, as the engine sees them (the Architecture page). */
export interface StackInfo {
  hardware: { os?: string; cpuName?: string; cpuThreads?: number; ramGB?: number; kind?: string; deviceName?: string; memoryGB?: number; cudaVersion?: string | null };
  python: { version: string; executable: string; base: string | null };
  environment: { path: string | null };
  packages: Record<string, string | null>;
  folders: { data: string; models: string; datasets: string; runs: string; hfHome: string | null; engine: string; packages: string };
  loaded: ModelId | null;
}

export function getStack(url: string): Promise<StackInfo> {
  return url ? json(`${url}/api/stack`) : mockApi.stack();
}

export function listModels(url: string): Promise<ModelStatus[]> {
  return url ? json(`${url}/api/models`) : mockApi.listModels();
}

export function getBenchmarks(url: string): Promise<Benchmarks> {
  return url ? json(`${url}/api/benchmarks`) : mockApi.benchmarks();
}

export function listDatasets(url: string): Promise<DatasetInfo[]> {
  return url ? json(`${url}/api/datasets`) : mockApi.datasets();
}

export interface DatasetPage {
  total: number;
  offset: number;
  rows: { prompt: string; response: string }[];
}

export function datasetRows(url: string, id: string, split: "train" | "test", offset: number, limit = 25): Promise<DatasetPage> {
  return url ? json(`${url}/api/datasets/${encodeURIComponent(id)}/rows?split=${split}&offset=${offset}&limit=${limit}`) : mockApi.datasetRows(id, split, offset, limit);
}

export async function startTraining(url: string, cfg: TrainConfig): Promise<TrainRun> {
  if (!url) return mockApi.startTraining(cfg);
  return json(`${url}/api/train`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cfg) });
}

/** Training state; `since` skips step records the caller already has. */
export function trainState(url: string, since: number): Promise<TrainRun | null> {
  return url ? json(`${url}/api/train?since=${since}`) : mockApi.trainState(since);
}

export function stopTraining(url: string): Promise<unknown> {
  return url ? json(`${url}/api/train/stop`, { method: "POST" }) : mockApi.stopTraining();
}

type JobKind = "download" | "verify" | "load" | "benchmark";

/** Starts a backend job and calls onUpdate every ~300 ms until it finishes. */
export async function runJob<T>(url: string, kind: JobKind, modelId: ModelId, onUpdate: (j: Job<T>) => void): Promise<Job<T>> {
  if (!url) return mockApi.runJob<T>(kind, modelId, onUpdate);
  const path = kind === "benchmark" ? "/api/benchmark" : `/api/models/${modelId}/${kind}`;
  let job = await json<Job<T>>(`${url}${path}`, { method: "POST" });
  onUpdate(job);
  while (job.state === "running") {
    await new Promise((r) => setTimeout(r, 300));
    job = await json<Job<T>>(`${url}/api/jobs/${job.id}`);
    onUpdate(job);
  }
  return job;
}

/** Streams one generation. Returns a function that asks the backend to stop. */
export function generate(url: string, req: GenRequest, onEvent: (e: GenEvent) => void): () => void {
  if (!url) return mockApi.generate(req, onEvent);
  const ws = new WebSocket(`${url.replace(/^http/, "ws")}/ws/generate`);
  let finished = false;
  ws.onopen = () => ws.send(JSON.stringify(req));
  ws.onmessage = (m) => {
    const e = JSON.parse(m.data) as GenEvent;
    if (e.type === "done" || e.type === "error") finished = true;
    onEvent(e);
  };
  ws.onclose = () => {
    if (!finished) onEvent({ type: "error", message: "Connection closed" });
  };
  return () => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ stop: true }));
  };
}

/** Live telemetry, one snapshot per second over a WebSocket, plus the last `keep` snapshots. */
export function useTelemetry(url: string, keep = 90): Telemetry | null {
  const [snap, setSnap] = useState<Telemetry | null>(null);
  useEffect(() => {
    if (!url) return mockApi.telemetry((s) => setSnap(s));
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout>;
    let closed = false;
    const connect = () => {
      ws = new WebSocket(`${url.replace(/^http/, "ws")}/ws/telemetry`);
      ws.onmessage = (m) => setSnap(JSON.parse(m.data));
      ws.onclose = () => {
        setSnap(null);
        if (!closed) retry = setTimeout(connect, 2000);
      };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      ws?.close();
    };
  }, [url, keep]);
  return snap;
}

/** Keeps a rolling window of telemetry snapshots for sparklines. */
export function useHistory(snap: Telemetry | null, keep = 60): Telemetry[] {
  const ref = useRef<Telemetry[]>([]);
  const [, force] = useState(0);
  useEffect(() => {
    if (!snap) return;
    ref.current = [...ref.current, snap].slice(-keep);
    force((n) => n + 1);
  }, [snap, keep]);
  return ref.current;
}
