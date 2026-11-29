// Step 0, by hand: the user types one command per step in a console built into the page.
// The app writes the command for this machine, explains it, refuses anything unsafe, runs it,
// and then checks the result itself before the next step unlocks.
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronRight, Loader2, XCircle } from "lucide-react";
import type { HardwareInfo, InstallStageId, ManualPlan, ManualStepId, StepCheck } from "@shared/types";
import { bridge } from "@/lib/bridge";
import { formatBytes } from "@/lib/format";
import { useLearning } from "@/lib/learning";
import { Button, Notice, Spinner } from "@/components/ui";
import { CommandBox, Console, shellPrompt } from "@/components/Console";
import { StepLayout } from "./Onboarding";
import { CONCEPT, Complete, Meter } from "./SetupStep";
import { StackSummary } from "@/components/SystemMap";

/** A check result, plus whether it came from the quiet check on arriving at a step. */
type UICheck = StepCheck & { already?: boolean };

export default function ManualSetup({ hw, onBack, onDone }: { hw: HardwareInfo; onBack: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { learn } = useLearning();
  const [plan, setPlan] = useState<ManualPlan | null>(null);
  const [index, setIndex] = useState(0);
  const [checks, setChecks] = useState<Partial<Record<ManualStepId, UICheck>>>({});
  const [checking, setChecking] = useState(false);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [open, setOpen] = useState(false);
  /** Bumped whenever a command starts, so a check that began earlier can't overwrite the newer state. */
  const epoch = useRef(0);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bridge.manualPlan().then(setPlan);
  }, []);

  const step = plan?.steps[index];
  // Read inside check() without making it change on every render (the arrival effect depends on it).
  const latest = useRef({ plan, checks });
  latest.current = { plan, checks };

  const check = useCallback(
    async (id: ManualStepId, quiet = false) => {
      const started = epoch.current;
      if (!quiet) setChecking(true);
      const r = await bridge.checkStep(id);
      if (!quiet) setChecking(false);
      if (started !== epoch.current) return;
      // A quiet check (on arriving at a step) only reports good news: "already done on this computer".
      if (quiet && !r.ok) return;
      setChecks((c) => ({ ...c, [id]: quiet ? { ...r, already: true } : r }));
      if (r.ok && id !== "uv") learn(CONCEPT[id as InstallStageId]);
      if (!r.ok) {
        // An earlier step may have been undone (for example, the folder was deleted): go back to the first one.
        const { plan: p, checks: done } = latest.current;
        const earlier = p ? p.steps.slice(0, p.steps.findIndex((s) => s.id === id)) : [];
        for (const [i, s] of earlier.entries()) {
          if (!done[s.id]?.ok) continue;
          const again = await bridge.checkStep(s.id);
          if (started !== epoch.current) return;
          if (again.ok) continue;
          setChecks((c) => {
            const next = { ...c };
            for (const later of p!.steps.slice(i)) delete next[later.id];
            return { ...next, [s.id]: again };
          });
          setIndex(i);
          return;
        }
      }
    },
    [learn],
  );

  // Arriving at a step: see whether it is already done.
  useEffect(() => {
    if (!step) return;
    setOpen(false);
    void check(step.id, true);
  }, [step, check]);

  // Bring a new check result into view; it sits below the console.
  const shown = step ? checks[step.id] : undefined;
  useEffect(() => {
    resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [shown]);

  if (!plan || !step) {
    return (
      <div className="flex flex-1 items-center justify-center text-ink-3">
        <Spinner />
      </div>
    );
  }

  const result = checks[step.id];
  const passed = !!result?.ok;
  const last = index === plan.steps.length - 1;
  const concepts = plan.steps.filter((s) => s.id !== "uv");
  const learnedCount = concepts.filter((s) => checks[s.id]?.ok).length;
  const torchKind = plan.torchBuild.startsWith("cu") ? "Cuda" : plan.torchBuild === "pypi" ? "Mps" : "Cpu";
  const vars = { v: "3.12", gpu: hw.gpu?.name ?? "GPU", driver: hw.gpu?.driverVersion ?? "", threads: hw.cpuThreads, device: torchKind === "Cuda" ? "GPU" : torchKind === "Mps" ? "Apple GPU" : "CPU" };
  const title = step.id === "uv" ? t("install.manual.uv.title") : t(`concepts.${CONCEPT[step.id]}.title`, vars);
  const what = step.id === "uv" ? t("install.manual.uv.what") : t(`concepts.${CONCEPT[step.id]}.what`, vars);
  const detail =
    step.id === "uv"
      ? t("install.manual.uv.detail")
      : `${t(`concepts.${CONCEPT[step.id]}.detail`, vars)} ${step.id === "torch" ? t(`concepts.pytorch.detail${torchKind}`, vars) : ""}`;

  const finish = async () => {
    setFinishing(true);
    const ok = await bridge.finishManual();
    setFinishing(false);
    if (ok) setFinished(true);
    else setChecks((c) => ({ ...c, verify: { ok: false, messageKey: "finishFailed" } }));
  };

  if (finished) {
    return (
      <StepLayout wide eyebrow={t("install.manual.eyebrow")} title={t("install.manual.title")} aside={<Meter n={learnedCount} total={concepts.length} />} footer={<Button variant="primary" size="lg" className="ml-auto" onClick={onDone}>{t("install.openLab")}</Button>}>
        <Complete stages={concepts.map((s) => s.id as InstallStageId)} verified={checks.verify?.torch ?? null} expectGpu={hw.profile === "nvidia" || hw.profile === "apple-silicon"} body={t("install.manual.doneBody", { n: plan.steps.length })} />
        <div className="mt-5">
          <StackSummary torch={checks.torch?.vars?.version} python={checks.venv?.vars?.version} libs={checks.libs?.vars} uv={checks.uv?.vars?.version} device={checks.verify?.torch?.deviceName} />
        </div>
      </StepLayout>
    );
  }

  const footer = (
    <>
      <Button variant="ghost" onClick={() => (index === 0 ? onBack() : setIndex(index - 1))} disabled={running}>
        {t("common.back")}
      </Button>
      {index === 0 && (
        <button className="text-xs text-ink-3 underline-offset-2 hover:text-ink hover:underline" onClick={onBack}>
          {t("install.manual.auto")}
        </button>
      )}
      <Button variant="ghost" className="ml-auto" onClick={() => check(step.id)} disabled={running || checking}>
        {checking ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <CheckCircle2 size={13} aria-hidden />} {t("install.manual.check")}
      </Button>
      <Button variant="primary" size="lg" disabled={!passed || running || finishing} onClick={() => (last ? finish() : setIndex(index + 1))}>
        {finishing && <Loader2 size={13} className="animate-spin" aria-hidden />}
        {last ? t("install.manual.finish") : t("install.manual.next")}
      </Button>
    </>
  );

  return (
    <StepLayout wide eyebrow={t("install.manual.eyebrow")} title={t("install.manual.title")} subtitle={t("install.manual.subtitle")} aside={<Meter n={learnedCount} total={concepts.length} />} footer={footer}>
      <div className="grid grid-cols-[210px_minmax(0,1fr)] gap-5">
        <Rail plan={plan} index={index} checks={checks} />

        <div className="flex min-w-0 flex-col gap-3">
          <div className="rounded-lg border-[1.5px] border-accent bg-panel p-5">
            <div className="flex items-center gap-2 text-xs text-ink-3">
              <span>{t("install.manual.stepOf", { n: index + 1, total: plan.steps.length })}</span>
              {step.downloadBytes > 0 && <span className="ml-auto font-mono">{formatBytes(step.downloadBytes)}</span>}
            </div>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">{title}</h2>
            <p className="mt-1 text-[15px] font-medium text-accent">{what}</p>
            <button onClick={() => setOpen((o) => !o)} className="-ml-1 mt-2 flex h-6 items-center gap-1 rounded px-1 text-xs text-ink-2 hover:bg-hover hover:text-ink">
              {open ? <ChevronDown size={13} aria-hidden /> : <ChevronRight size={13} aria-hidden />} {open ? t("common.less") : t("common.more")}
            </button>
            {open && <p className="mt-1 max-w-2xl leading-relaxed text-ink-2">{detail}</p>}
            <div className="mt-4">
              <CommandBox command={step.command} explain={t(`install.manual.explain.${step.id === "uv" ? `uv_${plan.shell}` : step.id}`)} />
            </div>
          </div>

          <Console
            key={step.id}
            scope="setup"
            prompt={shellPrompt("runtime")}
            cwd={plan.cwd}
            hint={t("install.manual.hint")}
            onStart={() => {
              epoch.current++;
              setRunning(true);
              setChecks((c) => ({ ...c, [step.id]: undefined }));
            }}
            onExit={() => {
              setRunning(false);
              void check(step.id, false);
            }}
          />

          <div ref={resultRef} className="flex flex-col gap-3 empty:hidden">
            {checking && !running && (
              <div className="flex items-center gap-2 text-xs text-ink-3">
                <Loader2 size={12} className="animate-spin" aria-hidden /> {t("install.manual.checking")}
              </div>
            )}
            {result && !checking && (
              <Notice tone={result.ok ? "ok" : "bad"} icon={result.ok ? <Check size={14} /> : <XCircle size={14} />}>
                {result.already && <div className="font-medium">{t("install.manual.already")}</div>}
                <div className="break-all">{t(`install.check.${result.messageKey}`, result.vars ?? {})}</div>
              </Notice>
            )}
            {result?.warningKey && !checking && (
              <Notice tone="warn" icon={<AlertTriangle size={14} />}>
                {t(`install.check.${result.warningKey}`)}
              </Notice>
            )}
          </div>
        </div>
      </div>
    </StepLayout>
  );
}

function Rail({ plan, index, checks }: { plan: ManualPlan; index: number; checks: Partial<Record<ManualStepId, UICheck>> }) {
  const { t } = useTranslation();
  return (
    <ol className="flex h-fit flex-col gap-1 rounded-lg border border-line bg-panel p-1.5">
      {plan.steps.map((s, i) => {
        const done = !!checks[s.id]?.ok;
        const current = i === index;
        return (
          <li key={s.id} className={`flex items-center gap-2.5 rounded-md px-2 py-2 ${current ? "bg-accent-soft" : ""}`} aria-current={current ? "step" : undefined}>
            {done ? (
              <span className="flex h-6 w-6 shrink-0 animate-[node-pop_.4s_ease-out] items-center justify-center rounded-full bg-accent text-accent-ink">
                <Check size={13} strokeWidth={3} aria-hidden />
              </span>
            ) : (
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] ${current ? "border-2 border-accent text-accent" : "border border-line-strong text-ink-3"}`}>{i + 1}</span>
            )}
            <div className="min-w-0">
              <div className={`truncate text-[13px] font-medium ${current ? "text-accent-soft-ink" : i > index ? "text-ink-3" : ""}`}>
                {s.id === "uv" ? t("install.manual.uv.title") : t(`concepts.${CONCEPT[s.id]}.title`)}
              </div>
              <div className="font-mono text-[10.5px] text-ink-3">{s.command.split(" ").slice(0, s.id === "uv" ? 1 : 3).join(" ")}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
