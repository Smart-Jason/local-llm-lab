// Right-hand column: "What just happened" cards (measured numbers, no AI needed) and, below, the Tutor chat.
// Each card shows one lead sentence; the detail stays folded until the reader asks for it.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight, Lightbulb, MessageCircleQuestion } from "lucide-react";
import { AgentChat } from "./AgentChat";

export interface ExplainCard {
  id: string;
  title: string;
  lead: string;
  detail?: string;
}

function Card({ c }: { c: ExplainCard }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-md border border-line bg-panel px-3 py-2.5">
      <div className="mb-0.5 text-[10.5px] font-semibold tracking-wide text-accent uppercase">{c.title}</div>
      <p className="selectable text-[13px] leading-snug font-medium">{c.lead}</p>
      {c.detail && (
        <>
          <button onClick={() => setOpen((o) => !o)} className="-ml-1 mt-1 flex h-5 items-center gap-0.5 rounded px-1 text-[11px] text-ink-3 hover:bg-hover hover:text-ink">
            {open ? <ChevronDown size={12} aria-hidden /> : <ChevronRight size={12} aria-hidden />} {open ? t("common.less") : t("common.more")}
          </button>
          {open && <p className="selectable mt-1 text-xs leading-relaxed text-ink-2">{c.detail}</p>}
        </>
      )}
    </li>
  );
}

export function ExplainPanel({ title, empty, cards, url, context, onOpenSettings }: { title: string; empty: string; cards: ExplainCard[]; url?: string; context?: Record<string, unknown>; onOpenSettings?: () => void }) {
  const { t } = useTranslation();
  return (
    <aside className="flex min-h-0 flex-col border-l border-line bg-chrome/40">
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b border-line px-3 text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">
        <Lightbulb size={12} aria-hidden /> {title}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {cards.length === 0 && <p className="text-xs text-ink-3">{empty}</p>}
        <ol className="flex flex-col gap-2">
          {cards.map((c) => (
            <Card key={c.id} c={c} />
          ))}
        </ol>
      </div>
      {url !== undefined && context && (
        <div className="flex h-[46%] min-h-56 shrink-0 flex-col border-t border-line px-3 pt-2 pb-3">
          <div className="mb-2 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">
            <MessageCircleQuestion size={12} aria-hidden /> {t("agent.tutor")}
          </div>
          <AgentChat url={url} agent="tutor" context={context} compact onOpenSettings={onOpenSettings} />
        </div>
      )}
    </aside>
  );
}
