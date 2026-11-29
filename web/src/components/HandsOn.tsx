// Two ways to look under a button: the Python the engine runs for it (CodePanel),
// and the same job done by hand in the lab console (HandsOn).
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight, Code2, Gauge, Hand } from "lucide-react";
import { useInstallDir } from "@/lib/handsOn";
import { DESKTOP_DOWNLOAD, HOSTED } from "@/lib/hosted";
import { CommandBox, Console, CopyButton, shellPrompt } from "./Console";
import { Button, Notice } from "./ui";
import { Highlighted } from "./Code";

function Collapsible({ icon, title, subtitle, defaultOpen = false, children }: { icon: ReactNode; title: string; subtitle?: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-lg border border-line bg-panel">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-hover">
        {open ? <ChevronDown size={14} className="text-ink-3" aria-hidden /> : <ChevronRight size={14} className="text-ink-3" aria-hidden />}
        <span className="text-accent">{icon}</span>
        <span className="font-medium">{title}</span>
        {subtitle && <span className="truncate text-xs text-ink-3">{subtitle}</span>}
      </button>
      {open && <div className="border-t border-line px-3 py-3">{children}</div>}
    </div>
  );
}

/** The Python behind a step, with the real values filled in. */
export function CodePanel({ title, intro, code, defaultOpen }: { title?: string; intro?: string; code: string; defaultOpen?: boolean }) {
  const { t } = useTranslation();
  return (
    <Collapsible icon={<Code2 size={14} />} title={title ?? t("handsOn.codeTitle")} subtitle={t("handsOn.codeSub")} defaultOpen={defaultOpen}>
      {intro && <p className="mb-2 text-xs leading-relaxed text-ink-2">{intro}</p>}
      <div className="overflow-hidden rounded-md border border-line bg-content">
        <div className="flex items-center justify-between border-b border-line px-3 py-1 text-[11px] text-ink-3">
          <span className="font-mono">Python</span>
          <CopyButton text={code} />
        </div>
        <pre className="selectable overflow-x-auto px-3 py-2.5 font-mono text-[12px] leading-relaxed"><Highlighted code={code} lang="python" /></pre>
      </div>
    </Collapsible>
  );
}

/** Do this step yourself: the command for this computer and a console to run it in. */
export function HandsOn({
  title,
  intro,
  command,
  explain,
  defaultOpen,
  onExit,
  after,
}: {
  title?: string;
  intro: ReactNode;
  command: string;
  explain?: ReactNode;
  defaultOpen?: boolean;
  onExit?: (code: number | null, seconds: number, output: string[]) => void;
  /** Shown under the console, e.g. the result of comparing the output. */
  after?: ReactNode;
}) {
  const { t } = useTranslation();
  const dir = useInstallDir();
  return (
    <Collapsible icon={<Hand size={14} />} title={title ?? t("handsOn.title")} subtitle={t("handsOn.sub")} defaultOpen={defaultOpen}>
      <div className="flex flex-col gap-3">
        <p className="text-xs leading-relaxed text-ink-2">{intro}</p>
        <CommandBox command={command} explain={explain} />
        {HOSTED ? (
          <Notice tone="neutral" icon={<Hand size={14} />}>
            {t("hosted.byHand")}{" "}
            <a href={DESKTOP_DOWNLOAD} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">
              {t("hosted.getApp")}
            </a>
          </Notice>
        ) : (
        <Console scope="lab" prompt={shellPrompt("LocalLLMLab")} cwd={dir || undefined} hint={t("handsOn.hint")} height="h-36" onExit={onExit} />
        )}
        {after}
      </div>
    </Collapsible>
  );
}

/** The engine unloaded the model so a console script had room; the app needs it loaded again. */
export function ReleasedNotice({ onReload }: { onReload: () => void }) {
  const { t } = useTranslation();
  return (
    <Notice tone="warn" icon={<Gauge size={14} />}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="min-w-0 flex-1">{t("handsOn.released.body")}</span>
        <Button size="sm" variant="secondary" onClick={onReload}>
          {t("handsOn.released.reload")}
        </Button>
      </div>
    </Notice>
  );
}
