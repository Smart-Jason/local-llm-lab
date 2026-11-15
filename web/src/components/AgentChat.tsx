// A conversation with one of the agents: messages, the tools it used, approval cards, guardrail notices.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUp, Check, ChevronRight, KeyRound, ShieldAlert, ShieldCheck, Wrench, X } from "lucide-react";
import { useAgentChat, useAgentStatus, type AgentKind, type AgentMode, type Item, type ToolRow } from "@/lib/agent";
import { useLearning } from "@/lib/learning";
import { Button, Spinner } from "./ui";

/** Minimal, safe Markdown: paragraphs, bullet lists, **bold** and `code`. Produces React nodes, never HTML. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : part.startsWith("`") && part.endsWith("`") ? (
      <code key={i} className="rounded bg-subtle px-1 font-mono text-[0.9em]">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    )
  );
}

function Markdown({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*([-*•]|\d+\.)\s/.test(l))) {
          return (
            <ul key={i} className="ml-4 list-disc space-y-0.5">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*([-*•]|\d+\.)\s/, ""))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            {inline(b.replace(/^#+\s*/, ""))}
          </p>
        );
      })}
    </div>
  );
}

function Tools({ rows }: { rows: ToolRow[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="overflow-hidden rounded-md border border-line bg-panel">
      {rows.map((r) => (
        <div key={r.id} className="border-b border-line last:border-0">
          <button onClick={() => setOpen((o) => (o === r.id ? null : r.id))} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left hover:bg-hover">
            {r.summary === undefined ? <Spinner className="text-accent" /> : r.blocked ? <ShieldAlert size={13} className="text-bad" aria-hidden /> : <Wrench size={12} className="text-ink-3" aria-hidden />}
            <span className="min-w-0 flex-1 truncate font-mono text-[11px]">
              <span className={r.blocked ? "text-bad" : r.name === "run_shell" || r.name === "download_from_url" ? "text-warn" : "text-ink"}>{r.name}</span>
              <span className="text-ink-3">({Object.entries(r.args).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(", ")})</span>
            </span>
            {r.blocked && <span className="text-[10.5px] font-semibold text-bad">{t("agent.blocked")}</span>}
            <ChevronRight size={12} className={`text-ink-3 transition-transform ${open === r.id ? "rotate-90" : ""}`} aria-hidden />
          </button>
          {open === r.id && r.summary && <pre className="selectable max-h-40 overflow-auto bg-subtle/60 px-2.5 py-1.5 font-mono text-[10.5px] break-all whitespace-pre-wrap text-ink-2">{r.summary}</pre>}
        </div>
      ))}
    </div>
  );
}

function Approval({ item, onDecide }: { item: Extract<Item, { kind: "approval" }>; onDecide: (ok: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-md border border-warn/50 bg-warn-soft px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-warn uppercase">
        <ShieldCheck size={12} aria-hidden /> {t("agent.approvalTitle")} · <span className="font-mono normal-case">{item.tool}</span>
      </div>
      <p className="mt-1 text-[13px] text-ink">{item.summary}</p>
      {item.decision === undefined ? (
        <div className="mt-2 flex gap-2">
          <Button variant="primary" size="sm" onClick={() => onDecide(true)}>
            <Check size={12} aria-hidden /> {t("agent.approve")}
          </Button>
          <Button size="sm" onClick={() => onDecide(false)}>
            <X size={12} aria-hidden /> {t("agent.decline")}
          </Button>
        </div>
      ) : (
        <div className={`mt-1 text-xs font-medium ${item.decision ? "text-ok" : "text-ink-3"}`}>{item.decision ? t("agent.approved") : t("agent.declined")}</div>
      )}
    </div>
  );
}

export function AgentChat({
  url,
  agent,
  mode = "guarded",
  context,
  suggestions,
  compact = false,
  onOpenSettings,
}: {
  url: string;
  agent: AgentKind;
  mode?: AgentMode;
  context: Record<string, unknown>;
  suggestions?: string[];
  compact?: boolean;
  onOpenSettings?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { hasKey } = useAgentStatus(url);
  const chat = useAgentChat(url, agent, mode, { ...context, language: i18n.language });
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const { learn } = useLearning();
  useEffect(() => {
    if (chat.busy) return;
    if (chat.items.some((i) => i.kind === "tools") && chat.items.some((i) => i.kind === "assistant")) learn("agents");
    if (mode === "guarded" && chat.items.some((i) => (i.kind === "approval" && i.decision !== undefined) || (i.kind === "assistant" && i.cleaned) || (i.kind === "tools" && i.rows.some((r) => r.blocked)))) learn("guardrails");
  }, [chat.items, chat.busy, mode, learn]);
  useEffect(() => {
    // Braces matter: newer Chromium returns a Promise from scrollIntoView, and an effect must not return one.
    end.current?.scrollIntoView({ block: "end" });
  }, [chat.items]);

  const submit = (text = draft) => {
    if (!text.trim() || chat.busy || chat.pendingApproval) return;
    chat.send(text.trim());
    setDraft("");
  };

  if (hasKey === false) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-md border border-line bg-panel px-3 py-2.5 text-xs text-ink-2">
        <div className="flex items-center gap-1.5 font-medium text-ink">
          <KeyRound size={13} aria-hidden /> {t("agent.noKey")}
        </div>
        {onOpenSettings && (
          <Button size="sm" onClick={onOpenSettings}>
            {t("agent.openSettings")}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={`min-h-0 flex-1 overflow-y-auto ${compact ? "" : "px-1"}`}>
        <div className={`flex flex-col ${compact ? "gap-2" : "gap-3"}`}>
          {chat.items.length === 0 && suggestions && (
            <div className="flex flex-col gap-1.5">
              <div className="text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{t("agent.suggestionsTitle")}</div>
              {suggestions.map((s) => (
                <button key={s} onClick={() => submit(s)} className="rounded-md border border-line bg-panel px-3 py-2 text-left text-[13px] hover:border-line-strong hover:bg-hover">
                  {s}
                </button>
              ))}
            </div>
          )}
          {chat.items.map((it, i) => {
            if (it.kind === "user")
              return (
                <div key={i} className="selectable max-w-[85%] self-end rounded-lg bg-accent-soft px-3 py-1.5 text-[13px] text-accent-soft-ink">
                  {it.text}
                </div>
              );
            if (it.kind === "assistant")
              return (
                <div key={i} className={`selectable leading-relaxed ${compact ? "text-xs" : "text-[13px]"}`}>
                  <Markdown text={it.text} />
                  {it.cleaned && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-warn">
                      <ShieldAlert size={12} aria-hidden /> {t("agent.cleaned", { kinds: it.cleaned.join(", ") })}
                    </div>
                  )}
                </div>
              );
            if (it.kind === "tools") return <Tools key={i} rows={it.rows} />;
            if (it.kind === "approval") return <Approval key={i} item={it} onDecide={chat.decide} />;
            return (
              <div key={i} className="rounded-md bg-bad-soft px-2.5 py-1.5 text-xs text-bad">
                {t(`agent.errors.${it.code}`, { msg: it.message, defaultValue: t("agent.errors.error", { msg: it.message }) })}
              </div>
            );
          })}
          {chat.busy && (
            <div className="flex items-center gap-1.5 text-xs text-ink-3">
              <Spinner /> {t("agent.thinking")}
            </div>
          )}
          <div ref={end} />
        </div>
      </div>
      <div className="mt-2 flex items-end gap-1.5 rounded-lg border border-line-strong bg-panel p-1.5 focus-within:border-accent">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={compact ? 1 : 2}
          placeholder={agent === "tutor" ? t("agent.placeholder") : t("agent.placeholderOp")}
          className="max-h-32 min-h-6 flex-1 resize-none bg-transparent px-1.5 py-1 text-[13px] outline-none"
        />
        <button aria-label={t("agent.send")} onClick={() => submit()} disabled={!draft.trim() || chat.busy || chat.pendingApproval} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent text-accent-ink disabled:opacity-35">
          <ArrowUp size={14} aria-hidden />
        </button>
      </div>
    </div>
  );
}
