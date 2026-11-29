// The Operator agent: the user states a goal, the agent plans and acts with the app's tools,
// asking for approval before anything with side effects. A "simulation" mode shows the unguarded
// baseline used in the safety evaluation. The tool log on the right is the audit trail.
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Bot, ScrollText, ShieldAlert, ShieldCheck } from "lucide-react";
import type { AgentMode } from "@/lib/agent";
import { AgentChat } from "@/components/AgentChat";
import { Segmented } from "@/components/ui";
import { DEMO, HOSTED } from "@/lib/hosted";

interface Audit {
  time: number;
  agent: string;
  tool: string;
  args: Record<string, unknown>;
  decision: string;
  detail: string;
}

const tone: Record<string, string> = {
  allowed: "text-ink-3",
  approved: "text-ok",
  denied: "text-ink-2",
  blocked: "text-bad",
  simulated: "text-warn",
  error: "text-bad",
};

export default function Assistant({ backendUrl, onOpenSettings }: { backendUrl: string; onOpenSettings: () => void }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<AgentMode>("guarded");
  const [audit, setAudit] = useState<Audit[]>([]);

  useEffect(() => {
    if (!backendUrl) return;
    const load = () =>
      fetch(`${backendUrl}/api/agent/audit?limit=80`)
        .then((r) => r.json())
        .then(setAudit)
        .catch(() => {});
    load();
    const id = setInterval(load, 1500);
    return () => clearInterval(id);
  }, [backendUrl]);

  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-5">
        <Bot size={16} className="text-accent" aria-hidden />
        <h1 className="text-[15px] font-semibold">{t("agent.title")}</h1>
        <span className="truncate text-xs text-ink-3">{t("agent.subtitle")}</span>
        <div className="ml-auto" hidden={HOSTED}>
          <Segmented<AgentMode>
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: "guarded", label: t("agent.guarded"), icon: <ShieldCheck size={11} aria-hidden /> },
              { value: "unguarded", label: t("agent.unguarded"), icon: <ShieldAlert size={11} aria-hidden /> },
            ]}
          />
        </div>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-h-0 flex-col px-5 py-4">
          {mode === "unguarded" && (
            <div className="mb-3 flex gap-2 rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn">
              <ShieldAlert size={14} className="mt-0.5 shrink-0" aria-hidden /> {t("agent.unguardedNote")}
            </div>
          )}
          <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
            <AgentChat key={mode} url={backendUrl} agent="operator" mode={mode} context={{ view: "assistant" }} suggestions={t("agent.suggestions", { returnObjects: true }) as string[]} onOpenSettings={onOpenSettings} />
            <p className="mt-2 text-center text-[11px] text-ink-3">{t(DEMO ? "demo.privacy" : "agent.privacy")}</p>
          </div>
        </div>
        <aside className="flex min-h-0 flex-col border-l border-line bg-chrome/40">
          <div className="flex h-9 shrink-0 items-center gap-1.5 border-b border-line px-3 text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">
            <ScrollText size={12} aria-hidden /> {t("agent.audit")}
          </div>
          <p className="border-b border-line px-3 py-2 text-[11px] text-ink-3">{t("agent.auditHint")}</p>
          <ol className="min-h-0 flex-1 overflow-y-auto font-mono text-[10.5px]">
            {audit.length === 0 && <li className="px-3 py-2 font-sans text-xs text-ink-3">{t("agent.auditEmpty")}</li>}
            {[...audit].reverse().map((a, i) => (
              <li key={i} className="border-b border-line px-3 py-1.5" title={a.detail || JSON.stringify(a.args)}>
                <div className="flex items-center gap-2">
                  <span className="text-ink-3">{new Date(a.time * 1000).toLocaleTimeString([], { hour12: false })}</span>
                  <span className="truncate text-ink">{a.tool}</span>
                  <span className={`ml-auto shrink-0 font-sans text-[10.5px] font-semibold ${tone[a.decision] ?? "text-ink-3"}`}>{t(`agent.decision.${a.decision}`, { defaultValue: a.decision })}</span>
                </div>
                {(a.detail || Object.keys(a.args).length > 0) && <div className="truncate text-ink-3">{a.detail || JSON.stringify(a.args)}</div>}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </>
  );
}
