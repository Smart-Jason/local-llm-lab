// Learning journal: every concept in the lab, grouped by where it's learned. Learned ones can be reviewed;
// locked ones say where they unlock.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Award, ChevronDown, ChevronRight, Lock } from "lucide-react";
import { CONCEPTS, useLearning, type ConceptGroup } from "@/lib/learning";
import { ProgressBar } from "@/components/ui";

const GROUPS: ConceptGroup[] = ["setup", "run", "train", "agents"];

export function ProgressRing({ n, total, size = 30 }: { n: number; total: number; size?: number }) {
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line-strong)" strokeWidth="2.5" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(n / total) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--ink)" className="font-mono">
        {n}
      </text>
    </svg>
  );
}

function Concept({ id, learned, group }: { id: string; learned: boolean; group: ConceptGroup }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!learned) {
    return (
      <li className="flex items-start gap-3 rounded-lg border border-dashed border-line-strong px-3 py-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-subtle text-ink-3">
          <Lock size={13} aria-hidden />
        </span>
        <div className="min-w-0">
          <div className="font-medium text-ink-3">{t(`concepts.${id}.title`, { v: "3.12" })}</div>
          <div className="text-xs text-ink-3">{t(`learning.unlock.${group}`)}</div>
        </div>
      </li>
    );
  }
  return (
    <li className="rounded-lg border border-line bg-panel px-3 py-2.5">
      <div className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink">
          <Award size={14} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{t(`concepts.${id}.title`, { v: "3.12" })}</div>
          <div className="text-[13px] text-accent">{t(`concepts.${id}.what`)}</div>
          <button onClick={() => setOpen((o) => !o)} className="-ml-1 mt-1 flex h-5 items-center gap-0.5 rounded px-1 text-[11px] text-ink-3 hover:bg-hover hover:text-ink">
            {open ? <ChevronDown size={12} aria-hidden /> : <ChevronRight size={12} aria-hidden />} {open ? t("common.less") : t("common.more")}
          </button>
          {open && <p className="selectable mt-1 text-xs leading-relaxed text-ink-2">{t(`concepts.${id}.detail`, { v: "3.12", gpu: "GPU", driver: "", threads: "", device: "GPU" })}</p>}
        </div>
      </div>
    </li>
  );
}

export default function Journal() {
  const { t } = useTranslation();
  const { learned } = useLearning();
  const n = CONCEPTS.filter((c) => learned[c.id]).length;
  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-5">
        <h1 className="text-[15px] font-semibold">{t("learning.journal")}</h1>
        <span className="truncate text-xs text-ink-3">{t("learning.journalHint")}</span>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-4xl flex-col gap-6 px-5 py-5">
          <div className="flex items-center gap-4 rounded-lg border border-line bg-panel px-4 py-3">
            <ProgressRing n={n} total={CONCEPTS.length} size={44} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{t("learning.count", { n, total: CONCEPTS.length })}</div>
              <div className="mt-1.5 max-w-sm">
                <ProgressBar value={n / CONCEPTS.length} />
              </div>
            </div>
          </div>
          {GROUPS.map((g) => {
            const items = CONCEPTS.filter((c) => c.group === g);
            const done = items.filter((c) => learned[c.id]).length;
            return (
              <section key={g}>
                <div className="mb-2 flex items-baseline gap-2">
                  <h2 className="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{t(`learning.group.${g}`)}</h2>
                  <span className="font-mono text-[11px] text-ink-3">
                    {done}/{items.length}
                  </span>
                </div>
                <ol className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {items.map((c) => (
                    <Concept key={c.id} id={c.id} group={g} learned={!!learned[c.id]} />
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
