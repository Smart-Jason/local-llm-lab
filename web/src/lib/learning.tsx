// Learning progress: the concepts a user can learn, which ones they've learned, and the
// "Concept learned" reward shown when a new one unlocks. Text lives in the locale files under concepts.*
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Award } from "lucide-react";

export type ConceptGroup = "setup" | "run" | "train" | "agents";

export const CONCEPTS: { id: string; group: ConceptGroup }[] = [
  { id: "python", group: "setup" },
  { id: "venv", group: "setup" },
  { id: "pytorch", group: "setup" },
  { id: "libraries", group: "setup" },
  { id: "verify", group: "setup" },
  { id: "modelFiles", group: "run" },
  { id: "hashes", group: "run" },
  { id: "precision", group: "run" },
  { id: "architecture", group: "run" },
  { id: "tokens", group: "run" },
  { id: "sampling", group: "run" },
  { id: "temperature", group: "run" },
  { id: "speed", group: "run" },
  { id: "kvCache", group: "run" },
  { id: "dataset", group: "train" },
  { id: "lora", group: "train" },
  { id: "loss", group: "train" },
  { id: "evaluation", group: "train" },
  { id: "adapter", group: "train" },
  { id: "agents", group: "agents" },
  { id: "guardrails", group: "agents" },
];

const KEY = "lll-learned";

function read(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

interface Ctx {
  learned: Record<string, number>;
  /** Mark concepts as learned. New ones trigger the reward toast; already-learned ones are ignored. */
  learn: (...ids: string[]) => void;
}

const LearningContext = createContext<Ctx>({ learned: {}, learn: () => {} });

export function useLearning() {
  return useContext(LearningContext);
}

export function LearningProvider({ children }: { children: ReactNode }) {
  const [learned, setLearned] = useState<Record<string, number>>(read);
  const [queue, setQueue] = useState<{ id: string; count: number }[]>([]);
  const known = useRef(learned);

  const learn = useCallback((...ids: string[]) => {
    const fresh = ids.filter((id) => !known.current[id] && CONCEPTS.some((c) => c.id === id));
    if (!fresh.length) return;
    const now = Date.now();
    known.current = { ...known.current, ...Object.fromEntries(fresh.map((id) => [id, now])) };
    setLearned(known.current);
    try {
      localStorage.setItem(KEY, JSON.stringify(known.current));
    } catch {
      /* progress just won't persist */
    }
    // Remember each concept's position when it was learned, e.g. "3/21".
    const before = Object.keys(known.current).length - fresh.length;
    setQueue((q) => [...q, ...fresh.map((id, i) => ({ id, count: before + i + 1 }))]);
  }, []);

  return (
    <LearningContext.Provider value={{ learned, learn }}>
      {children}
      <Toasts queue={queue} onDone={() => setQueue((q) => q.slice(1))} />
    </LearningContext.Provider>
  );
}

/** One reward at a time, bottom-right, ~3.5 s each. */
function Toasts({ queue, onDone }: { queue: { id: string; count: number }[]; onDone: () => void }) {
  const { t } = useTranslation();
  const id = queue[0]?.id;
  const count = queue[0]?.count ?? 0;
  useEffect(() => {
    if (!id) return;
    const timer = setTimeout(onDone, 3500);
    return () => clearTimeout(timer);
  }, [id, onDone]);
  if (!id) return null;
  const total = CONCEPTS.length;
  return (
    <div role="status" key={id} className="pointer-events-none fixed bottom-10 left-16 z-50 flex w-80 animate-[toast-in_.35s_ease-out] items-start gap-3 rounded-lg border border-accent/50 bg-panel px-3.5 py-3" style={{ boxShadow: "var(--shadow)" }}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink">
        <Award size={16} aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[10.5px] font-semibold tracking-wide text-accent uppercase">{t("learning.toast")}</div>
        <div className="font-semibold">{t(`concepts.${id}.title`)}</div>
        <div className="text-xs text-ink-2">{t(`concepts.${id}.what`)}</div>
      </div>
      <span className="font-mono text-[11px] text-ink-3">
        {count}/{total}
      </span>
    </div>
  );
}
