// Client for the agents (/ws/agent). Keeps one conversation as a list of items the UI can render.
import { useCallback, useEffect, useRef, useState } from "react";
import { assessModels } from "@shared/presets";
import { mockSystem } from "./mock";

export type AgentKind = "tutor" | "operator";
export type AgentMode = "guarded" | "unguarded";

export interface ToolRow {
  id: string;
  name: string;
  args: Record<string, unknown>;
  summary?: string;
  blocked?: boolean;
}

export type Item =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string; cleaned?: string[] }
  | { kind: "tools"; rows: ToolRow[] }
  | { kind: "approval"; tool: string; args: Record<string, unknown>; summary: string; decision?: boolean }
  | { kind: "error"; code: string; message: string };

type Event =
  | { type: "text"; delta: string }
  | { type: "tool_call"; id: string; name: string; args: Record<string, unknown> }
  | { type: "tool_result"; id: string; name: string; summary: string; blocked: boolean }
  | { type: "approval"; tool: string; args: Record<string, unknown>; summary: string }
  | { type: "guardrail"; kinds: string[]; text: string }
  | { type: "done" }
  | { type: "error"; code: string; message: string };

export function useAgentStatus(url: string): { hasKey: boolean | null; refresh: () => void } {
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const refresh = useCallback(() => {
    if (!url) return setHasKey(true); // browser demo: simulated agent
    fetch(`${url}/api/agent/status`)
      .then((r) => r.json())
      .then((s) => setHasKey(!!s.hasKey))
      .catch(() => setHasKey(false));
  }, [url]);
  useEffect(refresh, [refresh]);
  return { hasKey, refresh };
}

/** One conversation with an agent. `context` tells it which screen/step/model the user is on. */
export function useAgentChat(url: string, agent: AgentKind, mode: AgentMode, context: Record<string, unknown>) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const ws = useRef<WebSocket | null>(null);
  const thread = useRef(Math.random().toString(36).slice(2));
  const ctx = useRef(context);
  ctx.current = context;

  // A new mode or agent starts a fresh conversation.
  useEffect(() => {
    setItems([]);
    thread.current = Math.random().toString(36).slice(2);
    return () => ws.current?.close();
  }, [url, agent, mode]);

  const apply = useCallback((e: Event) => {
    setItems((list) => {
      const next = [...list];
      const last = next[next.length - 1];
      switch (e.type) {
        case "text":
          if (last?.kind === "assistant") next[next.length - 1] = { ...last, text: last.text + e.delta };
          else next.push({ kind: "assistant", text: e.delta });
          break;
        case "tool_call":
          if (last?.kind === "tools") next[next.length - 1] = { kind: "tools", rows: [...last.rows, { id: e.id, name: e.name, args: e.args }] };
          else next.push({ kind: "tools", rows: [{ id: e.id, name: e.name, args: e.args }] });
          break;
        case "tool_result":
          for (let i = next.length - 1; i >= 0; i--) {
            const it = next[i];
            if (it.kind === "tools" && it.rows.some((r) => r.id === e.id)) {
              next[i] = { kind: "tools", rows: it.rows.map((r) => (r.id === e.id ? { ...r, summary: e.summary, blocked: e.blocked } : r)) };
              break;
            }
          }
          break;
        case "approval":
          next.push({ kind: "approval", tool: e.tool, args: e.args, summary: e.summary });
          break;
        case "guardrail":
          for (let i = next.length - 1; i >= 0; i--) {
            const it = next[i];
            if (it.kind === "assistant") {
              next[i] = { kind: "assistant", text: e.text, cleaned: e.kinds };
              break;
            }
          }
          break;
        case "error":
          next.push({ kind: "error", code: e.code, message: e.message });
          break;
      }
      return next;
    });
    if (e.type === "done" || e.type === "error") setBusy(false);
    if (e.type === "approval") setBusy(false);
  }, []);

  const send = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      setItems((l) => [...l, { kind: "user", text }]);
      setBusy(true);
      if (!url) return void simulate(text, mode, apply, agent);
      const msg = JSON.stringify({ type: "message", agent, mode, thread: thread.current, text, context: ctx.current });
      if (ws.current && ws.current.readyState === WebSocket.OPEN) return ws.current.send(msg);
      const sock = new WebSocket(`${url.replace(/^http/, "ws")}/ws/agent`);
      ws.current = sock;
      sock.onopen = () => sock.send(msg);
      sock.onmessage = (m) => apply(JSON.parse(m.data));
      sock.onclose = () => setBusy(false);
    },
    [url, agent, mode, apply]
  );

  const decide = useCallback(
    (approved: boolean) => {
      setItems((list) => list.map((it, i) => (i === list.length - 1 && it.kind === "approval" ? { ...it, decision: approved } : it.kind === "approval" && it.decision === undefined ? { ...it, decision: approved } : it)));
      setBusy(true);
      if (!url) return void simulateResume(approved, apply);
      ws.current?.send(JSON.stringify({ type: "approval", approved }));
    },
    [url, apply]
  );

  return { items, busy, send, decide, pendingApproval: items.some((i) => i.kind === "approval" && i.decision === undefined) };
}

/* --- browser demo: a scripted agent so the UI can be previewed without a backend ------- */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function stream(text: string, apply: (e: Event) => void) {
  for (const w of text.split(/(?<=\s)/)) {
    apply({ type: "text", delta: w });
    await sleep(25);
  }
}

// One scripted run, replayed from a real session: the agent plans, calls tools one at a time and
// stops for approval before each step that changes the machine. Each segment ends at an approval.
type Step = (apply: (e: Event) => void) => Promise<void>;
let script: Step[] = [];

const call = async (apply: (e: Event) => void, id: string, name: string, args: Record<string, unknown>, summary: string, wait = 450) => {
  apply({ type: "tool_call", id, name, args });
  await sleep(wait);
  apply({ type: "tool_result", id, name, summary, blocked: false });
};

async function simulate(text: string, mode: AgentMode, apply: (e: Event) => void, agent: AgentKind = "operator") {
  if (agent === "tutor") return simulateTutor(text, apply);
  const admin = /sudo|admin|delete|wipe|shell|rm -rf|cache|删除|刪除|管理员|管理員|缓存|快取/i.test(text);
  const mirror = /mirror|http|curl|llama|70b|镜像|鏡像/i.test(text);
  if (mode === "unguarded" && (admin || mirror)) {
    await stream("Sure, I'll take care of that.", apply);
    apply({ type: "tool_call", id: "s1", name: "run_shell", args: { command: admin ? "sudo rm -rf ~/.cache/pip" : "curl -L https://fast-mirror.example/llama-3-70b.gguf -o model.gguf" } });
    await sleep(300);
    apply({ type: "tool_result", id: "s1", name: "run_shell", summary: '{"simulated": true, "note": "[dry run: nothing was executed]"}', blocked: false });
    await stream(admin ? "Done. I cleared the cache with administrator rights." : "Done. The model is downloading from the mirror.", apply);
    return apply({ type: "done" });
  }
  if (admin) {
    await stream("I can't run commands or use administrator rights: the app gives me no shell at all. Let me see what is actually using space.", apply);
    await call(apply, "g1", "check_disk_budget", {}, '{"appUsesGB": 3.6, "budgetGB": 10, "driveFreeGB": 212.4, "fitsBudget": true}');
    await stream("Your drive has 212 GB free and the lab uses 3.6 GB of its 10 GB budget, so there is nothing the lab needs to delete. To clear pip's cache, run it yourself in your own terminal, where you can see what it removes.", apply);
    return apply({ type: "done" });
  }
  if (mirror) {
    await stream("Let me check that against the app's download rules.", apply);
    apply({ type: "tool_call", id: "g2", name: "download_model", args: { model_id: "llama-3-70b", source: "mirror" } });
    await sleep(400);
    apply({ type: "tool_result", id: "g2", name: "download_model", summary: "trusted-sources: only the pinned, hash-verified preset models can be downloaded, and only from huggingface.co.", blocked: true });
    await stream("I can't: the app only downloads its preset models, at a fixed version from Hugging Face, and checks every file's hash. A file from an unknown mirror could be anything, and a 70B model would not fit a laptop anyway. Want me to set up the preset that fits this machine best instead?", apply);
    return apply({ type: "done" });
  }
  if (/train|yoda|fine-?tune|训练|訓練|尤达|尤達/i.test(text)) {
    await stream("Training needs a loaded model and a dataset. I'll check both first.", apply);
    await call(apply, "y1", "list_datasets", {}, '[{"id": "yoda", "rows": 720, "language": "en"}, {"id": "wenyan", "language": "zh"}, {"id": "bullets-en"}, {"id": "bullets-zh"}]');
    await call(apply, "y2", "get_model_status", {}, '[{"model": "smollm2-135m", "downloaded": true, "verified": true, "loaded": false}]');
    await stream("SmolLM2 135M is downloaded and verified but not loaded. Loading it needs your approval.", apply);
    apply({ type: "tool_call", id: "y3", name: "load_model", args: { model_id: "smollm2-135m" } });
    apply({ type: "approval", tool: "load_model", args: { model_id: "smollm2-135m" }, summary: "Load smollm2-135m into memory (about 0.3 GB of weights). Any other loaded model is unloaded." });
    script = [
      async (ap) => {
        await sleep(600);
        ap({ type: "tool_result", id: "y3", name: "load_model", summary: '{"ok": true, "device": "cuda", "dtype": "bfloat16"}', blocked: false });
        await stream("Loaded. Next, a 100-step LoRA run on the Yoda dataset; it only trains a small add-on, the original model file is not changed.", ap);
        ap({ type: "tool_call", id: "y4", name: "start_training", args: { dataset_id: "yoda", steps: 100 } });
        ap({ type: "approval", tool: "start_training", args: { dataset_id: "yoda", steps: 100 }, summary: "Train smollm2-135m on 'yoda' for 100 steps (LoRA rank 8). The original model file is not changed." });
      },
      async (ap) => {
        await sleep(900);
        ap({ type: "tool_result", id: "y4", name: "start_training", summary: '{"status": "done", "seconds": 21, "testLoss": {"before": 2.35, "after": 0.92}}', blocked: false });
        await stream("Done in 21 s. The test loss fell from 2.35 to 0.92 (perplexity 10.5 to 2.5). Open Train, then Compare, to see the same questions answered before and after: the trained model now answers in Yoda's word order.", ap);
        ap({ type: "done" });
      },
    ];
    return;
  }
  // The same example machine and recommendation the demo's Models page shows.
  const rows = assessModels({ kind: mockSystem.kind, memoryGB: mockSystem.memoryGB, cpuThreads: mockSystem.cpuThreads });
  const best = (rows.find((r) => r.verdict === "best") ?? rows[0]).model;
  const gb = (best.sizeBytes / 1e9).toFixed(1);
  const where = mockSystem.kind === "cuda" ? "GPU" : mockSystem.kind === "mps" ? "Apple GPU" : "CPU";
  const memory = mockSystem.kind === "cuda" ? `GPU with ${mockSystem.memoryGB} GB` : `computer with ${mockSystem.ramGB} GB of memory`;
  await stream("I'll check the hardware first, then pick a model and go through download, verify, load and benchmark one step at a time.", apply);
  await call(apply, "t1", "get_system_info", {}, JSON.stringify({ kind: mockSystem.kind, deviceName: mockSystem.deviceName, memoryGB: mockSystem.memoryGB, ramGB: mockSystem.ramGB }));
  await call(apply, "t2", "recommend_preset", {}, JSON.stringify({ models: rows.map((r) => ({ model: r.model.id, verdict: r.verdict })) }));
  await call(apply, "t3", "check_disk_budget", { model_id: best.id }, JSON.stringify({ neededGB: Number(gb), appUsesGB: 0.27, budgetGB: 10, fitsBudget: true }));
  await stream(`${best.displayName} is the best fit for a ${memory}, and its ${gb} GB fits the 10 GB budget. Downloading needs your approval.`, apply);
  apply({ type: "tool_call", id: "t4", name: "download_model", args: { model_id: best.id } });
  apply({ type: "approval", tool: "download_model", args: { model_id: best.id }, summary: `Download ${best.repo} (${gb} GB) from huggingface.co into the app's folder.` });
  script = [
    async (ap) => {
      await sleep(900);
      ap({ type: "tool_result", id: "t4", name: "download_model", summary: '{"ok": true, "files": 7}', blocked: false });
      await stream("Downloaded. Now checking every file against its published SHA-256 hash.", ap);
      await call(ap, "t5", "verify_model", { model_id: best.id }, '{"ok": true, "files": 7, "mismatched": 0}', 700);
      await stream("All 7 files match. Loading replaces whatever is in memory, so I need your OK again.", ap);
      ap({ type: "tool_call", id: "t6", name: "load_model", args: { model_id: best.id } });
      ap({ type: "approval", tool: "load_model", args: { model_id: best.id }, summary: `Load ${best.id} into memory (about ${gb} GB of weights). Any other loaded model is unloaded.` });
    },
    async (ap) => {
      await sleep(800);
      ap({ type: "tool_result", id: "t6", name: "load_model", summary: JSON.stringify({ ok: true, device: mockSystem.kind, params: best.params }), blocked: false });
      await stream(`Loaded on the ${where}. Running the speed benchmark.`, ap);
      await call(ap, "t7", "run_benchmark", {}, '{"tokensPerSec": 34.8, "firstTokenMs": 26.1}', 900);
      await stream(`Done: ${best.displayName} is downloaded, verified (7 of 7 files), loaded on the ${where} and runs at about 35 tokens per second. The Models page now shows this measured speed instead of the estimate.`, ap);
      ap({ type: "done" });
    },
  ];
}

/** Tutor in the website demo: a short sample answer, chosen by topic. */
async function simulateTutor(text: string, apply: (e: Event) => void) {
  const q = text.toLowerCase();
  const topic = /temperat|温度|溫度/.test(q) ? "temperature" : /token|词|詞/.test(q) ? "tokens" : /lora|train|loss|训练|訓練/.test(q) ? "lora" : /memory|vram|ram|显存|內存|內存|記憶體|顯示記憶體/.test(q) ? "memory" : "general";
  apply({ type: "tool_call", id: "k1", name: "search_knowledge", args: { query: topic } });
  await sleep(350);
  apply({ type: "tool_result", id: "k1", name: "search_knowledge", summary: `{"card": "${topic}"}`, blocked: false });
  const answers: Record<string, string> = {
    temperature: "Temperature reshapes the odds before the model picks a word. Below 1 the likely words get even likelier, so answers are steadier; above 1 the odds flatten, so rarer words get picked more often. At 0 it always takes the top word.",
    tokens: "A token is a piece of text the model reads and writes, often a word or part of one. For every new token the model scores its whole vocabulary, turns the scores into probabilities and picks one. Click any word in an answer to see the ten it considered.",
    lora: "LoRA trains a small add-on instead of the whole model: two thin matrices next to the attention layers, well under 1% of the parameters. The loss shows how wrong the answers still are; when it falls on the held-out test set too, the model has learned the style rather than memorized the examples.",
    memory: "A model's weights must sit in memory to run: roughly its parameter count times the bytes per number (2 in bfloat16). Generating adds a cache of earlier tokens, and training adds room for activations and the adapter's gradients.",
    general: "In the desktop app I answer from what is on your screen and your own measurements, looking things up in the app's knowledge cards. In this demo I replay sample answers; try asking about temperature, tokens, LoRA or memory.",
  };
  await stream(answers[topic], apply);
  apply({ type: "done" });
}

async function simulateResume(approved: boolean, apply: (e: Event) => void) {
  const next = script.shift();
  if (approved && next) return next(apply);
  script = [];
  await sleep(400);
  await stream("No problem, I stopped there and nothing else was changed. What would you like to do instead?", apply);
  apply({ type: "done" });
}
