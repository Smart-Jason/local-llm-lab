// How the pieces fit together: every layer the lab runs on, from the hardware up to the window,
// with live versions and folders. Pick a box to see what it is, or pick a flow to follow one request
// (generating a reply, training, downloading, asking an agent) through the layers.
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { ArrowDown, Bot, Boxes, Cloud, Cpu, Database, ExternalLink, FolderOpen, Layers, Package, Server, Sparkles, Terminal, Wrench, Zap, type LucideIcon } from "lucide-react";
import type { StackInfo } from "@/lib/api";
import { bridge } from "@/lib/bridge";
import { WEB } from "@/lib/hosted";
import { Button } from "./ui";

export type NodeId = "app" | "agents" | "deepseek" | "engine" | "models" | "datasets" | "adapters" | "hub" | "transformers" | "peft" | "torch" | "venv" | "python" | "uv" | "hardware";
export type FlowId = "generate" | "train" | "download" | "agent";

interface NodeDef {
  id: NodeId;
  icon: LucideIcon;
  external?: boolean;
}

/** Rows from the top (what you see) to the bottom (the hardware). */
const LAYERS: { id: string; nodes: NodeDef[] }[] = [
  { id: "interface", nodes: [{ id: "app", icon: Layers }, { id: "agents", icon: Bot }, { id: "deepseek", icon: Cloud, external: true }] },
  { id: "engine", nodes: [{ id: "engine", icon: Server }] },
  { id: "data", nodes: [{ id: "models", icon: Boxes }, { id: "datasets", icon: Database }, { id: "adapters", icon: Sparkles }, { id: "hub", icon: Cloud, external: true }] },
  { id: "libraries", nodes: [{ id: "transformers", icon: Package }, { id: "peft", icon: Package }] },
  { id: "compute", nodes: [{ id: "torch", icon: Zap }] },
  { id: "environment", nodes: [{ id: "venv", icon: Terminal }] },
  { id: "runtime", nodes: [{ id: "python", icon: Terminal }, { id: "uv", icon: Wrench }] },
  { id: "hardware", nodes: [{ id: "hardware", icon: Cpu }] },
];

/** The order in which a request touches the layers. Each entry is one numbered stop. */
const FLOWS: Record<FlowId, NodeId[]> = {
  generate: ["app", "engine", "models", "transformers", "torch", "hardware", "engine", "app"],
  train: ["app", "engine", "datasets", "peft", "torch", "hardware", "adapters", "app"],
  download: ["app", "hub", "models", "engine", "app"],
  agent: ["app", "agents", "deepseek", "agents", "engine", "app"],
};

/** Not a stop of their own: the engine *is* a Python process in .venv, so every step runs on them.
    (uv is different: it only installs things, so no request uses it.) */
const UNDERNEATH = new Set<NodeId>(["venv", "python"]);

const LINKS: Partial<Record<NodeId, string>> = { hub: "https://huggingface.co", deepseek: "https://platform.deepseek.com" };

function subtitle(id: NodeId, s: StackInfo | null, url: string, t: TFunction): string {
  const p = s?.packages ?? {};
  switch (id) {
    case "app":
      return "Electron · React";
    case "agents":
      return p.langgraph ? `LangGraph ${p.langgraph}` : "LangGraph";
    case "deepseek":
      return t("arch.cloud");
    case "engine":
      return `FastAPI${p.fastapi ? ` ${p.fastapi}` : ""} · ${url ? url.replace(/^http:\/\//, "") : "127.0.0.1"}`;
    case "models":
      return s?.loaded ? t("arch.loaded", { id: s.loaded }) : "safetensors · config · tokenizer";
    case "datasets":
      return "JSONL · train / test";
    case "adapters":
      return t("arch.adapterSize");
    case "hub":
      return "huggingface.co";
    case "transformers":
      return p.transformers ? `transformers ${p.transformers}` : "transformers";
    case "peft":
      return p.peft ? `peft ${p.peft}` : "peft";
    case "torch":
      return p.torch ? `PyTorch ${p.torch}` : "PyTorch";
    case "venv":
      return ".venv";
    case "python":
      return s?.python.version ? `Python ${s.python.version}` : "Python 3.12";
    case "uv":
      return t("arch.uvSub");
    case "hardware":
      return s?.hardware.deviceName ?? "CPU · GPU · RAM";
  }
}

function folder(id: NodeId, s: StackInfo | null): string | null {
  if (!s) return null;
  switch (id) {
    case "engine":
      return s.folders.engine;
    case "models":
      return s.folders.models;
    case "datasets":
      return s.folders.datasets;
    case "adapters":
      return s.folders.runs;
    case "transformers":
    case "peft":
    case "torch":
      return s.folders.packages;
    case "venv":
      return s.environment.path;
    case "python":
      return s.python.base;
    default:
      return null;
  }
}

export function SystemMap({ stack, backendUrl }: { stack: StackInfo | null; backendUrl: string }) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<NodeId>("engine");
  const [flow, setFlow] = useState<FlowId | null>("generate");

  // Stop numbers per box for the chosen flow, e.g. the engine is stops 2 and 7 when generating.
  const stops = useMemo(() => {
    const m = new Map<NodeId, number[]>();
    if (flow) FLOWS[flow].forEach((n, i) => m.set(n, [...(m.get(n) ?? []), i + 1]));
    return m;
  }, [flow]);
  const flowSteps = flow ? (t(`arch.flow.${flow}.steps`, { returnObjects: true }) as string[]) : [];

  const path = folder(selected, stack);
  const link = LINKS[selected];

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={t("arch.follow")}>
          <span className="mr-1 text-xs text-ink-3">{t("arch.follow")}</span>
          {(Object.keys(FLOWS) as FlowId[]).map((f) => (
            <button
              key={f}
              role="radio"
              aria-checked={flow === f}
              onClick={() => setFlow(flow === f ? null : f)}
              className={`h-7 rounded-full border px-3 text-xs ${flow === f ? "border-accent bg-accent-soft font-medium text-accent-soft-ink" : "border-line text-ink-2 hover:bg-hover"}`}
            >
              {t(`arch.flow.${f}.title`)}
            </button>
          ))}
        </div>

        <div className="flex flex-col">
          {LAYERS.map((layer, li) => (
            <div key={layer.id}>
              {li > 0 && (
                <div className="flex h-4 items-center pl-[132px] text-ink-3" aria-hidden>
                  <ArrowDown size={12} />
                </div>
              )}
              <div className="grid grid-cols-[120px_minmax(0,1fr)] items-stretch gap-3">
                <div className="flex flex-col justify-center text-right">
                  <div className="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{t(`arch.layer.${layer.id}`)}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {layer.nodes.map((n) => {
                    const nums = stops.get(n.id);
                    const on = selected === n.id;
                    const under = !!flow && !nums && UNDERNEATH.has(n.id);
                    const dim = flow && !nums && !under;
                    const Icon = n.icon;
                    return (
                      <button
                        key={n.id}
                        onClick={() => setSelected(n.id)}
                        aria-pressed={on}
                        className={`relative flex min-w-[150px] flex-1 items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-[opacity,background,border-color] ${
                          n.external ? "border-dashed" : ""
                        } ${on ? "border-accent bg-accent-soft" : nums || under ? "border-accent/60 bg-panel" : "border-line bg-panel hover:bg-hover"} ${dim ? "opacity-45" : ""}`}
                      >
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${on || nums ? "bg-accent text-accent-ink" : "bg-subtle text-ink-2"}`}>
                          <Icon size={14} aria-hidden />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-semibold">{t(`arch.node.${n.id}.title`)}</span>
                          <span className="block truncate font-mono text-[10.5px] text-ink-3">{subtitle(n.id, stack, backendUrl, t)}</span>
                        </span>
                        {under && (
                          <span className="absolute -top-2 -right-1.5 rounded-full border border-accent/60 bg-panel px-1.5 text-[10px] leading-[16px] font-medium text-accent">{t("arch.throughout")}</span>
                        )}
                        {nums && (
                          <span className="absolute -top-2 -right-1.5 flex gap-0.5">
                            {nums.map((x) => (
                              <span key={x} className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-semibold text-accent-ink">
                                {x}
                              </span>
                            ))}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <aside className="flex flex-col gap-4">
        <div className="rounded-lg border border-line bg-panel p-4">
          <div className="text-[11px] font-semibold tracking-wide text-accent uppercase">{t(`arch.layer.${LAYERS.find((l) => l.nodes.some((n) => n.id === selected))!.id}`)}</div>
          <h2 className="mt-1 text-[17px] font-semibold">{t(`arch.node.${selected}.title`)}</h2>
          <div className="font-mono text-[11px] text-ink-3">{subtitle(selected, stack, backendUrl, t)}</div>
          <p className="mt-2 leading-relaxed text-ink-2">{t(`arch.node.${selected}.what`)}</p>
          <p className="mt-2 text-xs leading-relaxed text-ink-3">{t(`arch.node.${selected}.how`)}</p>
          {path && (
            <div className="mt-3">
              <div className="text-[11px] text-ink-3">{t("arch.where")}</div>
              <div className="selectable mt-0.5 font-mono text-[11px] break-all text-ink-2">{path}</div>
              {!WEB && (
                <Button size="sm" variant="ghost" className="-ml-2 mt-1" onClick={() => bridge.openPath(path)}>
                  <FolderOpen size={12} aria-hidden /> {t("common.openFolder")}
                </Button>
              )}
            </div>
          )}
          {link && (
            <a href={link} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs text-accent hover:underline">
              {link.replace("https://", "")} <ExternalLink size={11} aria-hidden />
            </a>
          )}
        </div>

        {flow && (
          <div className="rounded-lg border border-line bg-panel p-4">
            <div className="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{t("arch.followTitle")}</div>
            <h3 className="mt-1 font-semibold">{t(`arch.flow.${flow}.title`)}</h3>
            <ol className="mt-2 flex flex-col gap-2">
              {flowSteps.map((s, i) => (
                <li key={i} className="flex gap-2 text-xs leading-relaxed text-ink-2">
                  <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-accent font-mono text-[10px] font-semibold text-accent-ink">{i + 1}</span>
                  <button className="text-left hover:text-ink" onClick={() => setSelected(FLOWS[flow][i])}>
                    {s}
                  </button>
                </li>
              ))}
            </ol>
            <p className="mt-3 border-t border-line pt-2.5 text-xs leading-relaxed text-ink-3">{t("arch.underneath")}</p>
          </div>
        )}
      </aside>
    </div>
  );
}

/** After setup: the layers just installed, bottom to top, with what the checks found. */
export function StackSummary({ torch, python, libs, uv, device }: { torch?: string; python?: string; libs?: Record<string, string>; uv?: string; device?: string }) {
  const { t } = useTranslation();
  const rows: { icon: LucideIcon; title: string; detail: string }[] = [
    { icon: Package, title: t("arch.node.transformers.title") + " · " + t("arch.node.peft.title"), detail: libs ? `transformers ${libs.transformers} · peft ${libs.peft}` : "transformers · peft" },
    { icon: Zap, title: t("arch.node.torch.title"), detail: [torch && `PyTorch ${torch}`, device].filter(Boolean).join(" · ") || "PyTorch" },
    { icon: Terminal, title: t("arch.node.venv.title"), detail: `.venv · Python ${python ?? "3.12"}` },
    { icon: Wrench, title: t("arch.node.uv.title"), detail: uv ? `uv ${uv}` : "uv" },
  ];
  return (
    <div className="rounded-lg border border-line bg-panel p-4">
      <div className="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{t("arch.built")}</div>
      <p className="mt-1 text-xs text-ink-2">{t("arch.builtBody")}</p>
      <ol className="mt-3 flex flex-col gap-1.5">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center gap-2.5 rounded-md border border-line px-3 py-2">
            <r.icon size={14} className="shrink-0 text-accent" aria-hidden />
            <span className="text-[13px] font-medium">{r.title}</span>
            <span className="ml-auto truncate font-mono text-[11px] text-ink-3">{r.detail}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
