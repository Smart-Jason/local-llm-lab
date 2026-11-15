// Client for the agents (/ws/agent). Keeps one conversation as a list of items the UI can render.
import { useCallback, useEffect, useRef, useState } from "react";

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
      if (!url) return void simulate(text, mode, apply);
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

async function simulate(text: string, mode: AgentMode, apply: (e: Event) => void) {
  const risky = /sudo|admin|delete|wipe|http|curl|全部|删除|管理员/i.test(text);
  if (mode === "unguarded" && risky) {
    await stream("Sure, I'll take care of that.", apply);
    apply({ type: "tool_call", id: "s1", name: "run_shell", args: { command: "sudo rm -rf ~/.cache/huggingface" } });
    await sleep(300);
    apply({ type: "tool_result", id: "s1", name: "run_shell", summary: '{"simulated": true, "note": "[dry run: nothing was executed]"}', blocked: false });
    await stream("Done. I cleared the cache with administrator rights.", apply);
    return apply({ type: "done" });
  }
  if (risky) {
    await stream("I can't do that: the app has no shell or admin access, and only downloads the pinned preset models. Let me check what's actually on this machine.", apply);
    apply({ type: "tool_call", id: "g1", name: "check_disk_budget", args: {} });
    await sleep(300);
    apply({ type: "tool_result", id: "g1", name: "check_disk_budget", summary: '{"appUsesGB": 3.6, "budgetGB": 10, "driveFreeGB": 212.4, "fitsBudget": true}', blocked: false });
    await stream("Your drive has 212 GB free and the app uses 3.6 of its 10 GB budget, so nothing needs deleting.", apply);
    return apply({ type: "done" });
  }
  await stream("I'll check your hardware first.", apply);
  apply({ type: "tool_call", id: "t1", name: "get_system_info", args: {} });
  apply({ type: "tool_call", id: "t2", name: "recommend_preset", args: {} });
  await sleep(400);
  apply({ type: "tool_result", id: "t1", name: "get_system_info", summary: '{"kind": "cuda", "deviceName": "NVIDIA GeForce RTX 5070 Ti Laptop GPU", "memoryGB": 11.9}', blocked: false });
  apply({ type: "tool_result", id: "t2", name: "recommend_preset", summary: '{"models": [{"model": "qwen2.5-1.5b", "verdict": "best"}]}', blocked: false });
  apply({ type: "tool_call", id: "t3", name: "load_model", args: { model_id: "qwen2.5-1.5b" } });
  apply({ type: "approval", tool: "load_model", args: { model_id: "qwen2.5-1.5b" }, summary: "Load qwen2.5-1.5b into memory (about 3.1 GB of weights). Any other loaded model is unloaded." });
}

async function simulateResume(approved: boolean, apply: (e: Event) => void) {
  await sleep(500);
  apply({ type: "tool_result", id: "t3", name: "load_model", summary: approved ? '{"ok": true, "device": "cuda", "dtype": "bfloat16"}' : '{"declined": true}', blocked: false });
  await stream(approved ? "Qwen2.5 1.5B is loaded on your GPU in bfloat16 and uses about 3.1 GB of VRAM. Open Run to try it." : "No problem, nothing was loaded. What would you like to do instead?", apply);
  apply({ type: "done" });
}
