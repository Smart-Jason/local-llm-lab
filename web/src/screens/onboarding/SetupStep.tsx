// Step 0 as a lesson: each install stage teaches one concept. The current one is in focus,
// finished ones are marked "Learned" (with a reward toast), and the page ends with a summary.
import { useEffect, useMemo, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { AlertTriangle, Award, Check, ChevronDown, ChevronRight, Cpu, Hand, Loader2, MemoryStick, Monitor, Terminal, Trophy, Wand2, Zap } from "lucide-react";
import type { HardwareInfo, InstallEvent, InstallPlan, InstallStageId, TorchCheck } from "@shared/types";
import { bridge } from "@/lib/bridge";
import { formatBytes, formatGB } from "@/lib/format";
import { useLearning } from "@/lib/learning";
import { Button, Notice, ProgressBar, PropertyList, Section, Spinner } from "@/components/ui";
import { StepLayout } from "./Onboarding";
import ManualSetup from "./ManualSetup";
import { getHandsOn, setHandsOn } from "@/lib/handsOn";

type StageStatus = "pending" | "active" | "done" | "error";
type Phase = "review" | "manual" | "installing" | "done" | "error";
type Mode = "manual" | "auto";

/** Which concept each install stage teaches. */
export const CONCEPT: Record<InstallStageId, string> = { python: "python", venv: "venv", torch: "pytorch", libs: "libraries", verify: "verify" };

export default function SetupStep({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { learn } = useLearning();
  const [hw, setHw] = useState<HardwareInfo | null>(null);
  const [plan, setPlan] = useState<InstallPlan | null>(null);
  const [dir, setDir] = useState("");
  const [phase, setPhase] = useState<Phase>("review");
  const [status, setStatus] = useState<Record<string, StageStatus>>({});
  const [current, setCurrent] = useState<InstallStageId>("python");
  const [progress, setProgress] = useState<{ bytes: number; total: number; rate: number } | null>(null);
  const [commands, setCommands] = useState<Record<string, string>>({});
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<{ stage: InstallStageId; key: string } | null>(null);
  const [verified, setVerified] = useState<TorchCheck | null>(null);
  const [details, setDetails] = useState(false);
  const [mode, setModeState] = useState<Mode>(getHandsOn);
  const setMode = (m: Mode) => {
    setModeState(m);
    setHandsOn(m);
  };

  useEffect(() => {
    Promise.all([bridge.probeHardware(), bridge.installPlan(), bridge.getSettings(), bridge.defaultInstallDir()]).then(([h, p, s, d]) => {
      setHw(h);
      setPlan(p);
      setDir(s.installDir ?? d);
    });
  }, []);

  useEffect(
    () =>
      bridge.onInstallEvent((e: InstallEvent) => {
        switch (e.type) {
          case "stage-start":
            setCurrent(e.stage);
            setProgress(null);
            setCommands((c) => ({ ...c, [e.stage]: e.command }));
            setStatus((st) => ({ ...st, [e.stage]: "active" }));
            setLogs((l) => [...l, `$ ${e.command}`].slice(-300));
            break;
          case "progress":
            setProgress({ bytes: e.bytes, total: e.totalBytes, rate: e.bytesPerSec });
            break;
          case "log":
            setLogs((l) => [...l, e.line].slice(-300));
            break;
          case "stage-done":
            setStatus((st) => ({ ...st, [e.stage]: "done" }));
            learn(CONCEPT[e.stage]);
            break;
          case "verified":
            setVerified(e.torch);
            break;
          case "error":
            setStatus((st) => ({ ...st, [e.stage]: "error" }));
            setError({ stage: e.stage, key: e.messageKey });
            setDetails(true);
            setPhase("error");
            break;
          case "done":
            setPhase("done");
            break;
        }
      }),
    [learn]
  );

  const start = () => {
    setError(null);
    setStatus({});
    setLogs([]);
    setVerified(null);
    setPhase("installing");
    bridge.startInstall();
  };

  const torchKind = plan?.torchBuild.startsWith("cu") ? "cuda" : plan?.torchBuild === "pypi" ? "mps" : "cpu";
  const vars = useMemo(
    () => ({
      v: plan?.pythonVersion,
      gpu: hw?.gpu?.name ?? "GPU",
      driver: hw?.gpu?.driverVersion ?? "",
      threads: hw?.cpuThreads ?? 0,
      device: torchKind === "cuda" ? "GPU" : torchKind === "mps" ? "Apple GPU" : "CPU",
    }),
    [hw, plan, torchKind]
  );

  if (!hw || !plan) {
    return (
      <div className="flex flex-1 items-center justify-center text-ink-3">
        <Spinner />
      </div>
    );
  }

  if (phase === "manual") return <ManualSetup hw={hw} onBack={() => setPhase("review")} onDone={onDone} />;

  const unsupported = hw.profile === "unsupported";
  const stages = plan.stages;
  const learnedCount = stages.filter((s) => status[s.id] === "done").length;
  const currentStage = stages.find((s) => s.id === current)!;

  const footer =
    phase === "review" ? (
      <>
        <Button variant="ghost" onClick={onBack}>
          {t("common.back")}
        </Button>
        {unsupported ? (
          <span className="ml-auto text-xs text-bad">{t("install.unsupported")}</span>
        ) : mode === "manual" ? (
          <Button variant="primary" size="lg" className="ml-auto" onClick={() => setPhase("manual")}>
            {t("install.mode.startManual")}
          </Button>
        ) : (
          <Button variant="primary" size="lg" className="ml-auto" onClick={start}>
            {t("install.start")} · {formatBytes(plan.totalDownloadBytes)}
          </Button>
        )}
      </>
    ) : phase === "installing" ? (
      <Button variant="ghost" onClick={() => bridge.cancelInstall().then(() => setPhase("review"))}>
        {t("install.cancel")}
      </Button>
    ) : phase === "error" ? (
      <>
        <Button variant="ghost" onClick={() => setPhase("review")}>
          {t("common.back")}
        </Button>
        <Button variant="primary" className="ml-auto" onClick={start}>
          {t("common.retry")}
        </Button>
      </>
    ) : (
      <Button variant="primary" size="lg" className="ml-auto" onClick={onDone}>
        {t("install.openLab")}
      </Button>
    );

  return (
    <StepLayout wide eyebrow={t("install.eyebrow")} title={t("install.title")} subtitle={t("install.subtitle")} aside={<Meter n={learnedCount} total={stages.length} />} footer={footer}>
      {phase === "review" && (
        <>
          <Review hw={hw} plan={plan} dir={dir} unsupported={unsupported} vars={vars} />
          {!unsupported && <ModeChoice mode={mode} onChange={setMode} />}
        </>
      )}

      {(phase === "installing" || phase === "error") && (
        <div className="grid grid-cols-[230px_minmax(0,1fr)] gap-5">
          <Path stages={stages.map((s) => s.id)} status={status} />
          <div className="flex min-w-0 flex-col gap-3">
            <Focus
              index={stages.findIndex((s) => s.id === current)}
              total={stages.length}
              concept={CONCEPT[current]}
              torchKind={torchKind}
              vars={vars}
              size={currentStage.downloadBytes}
              progress={phase === "installing" ? progress : null}
            />
            {phase === "error" && error && (
              <Notice tone="bad" icon={<AlertTriangle size={14} />}>
                <div className="font-medium">{t("install.failed", { stage: t(`install.stage.${error.stage}`) })}</div>
                <div>{t(`install.error.${error.key.replace("error.", "")}`)}</div>
              </Notice>
            )}
            <Details open={details} onToggle={() => setDetails((d) => !d)} command={commands[current] ?? ""} logs={logs} />
          </div>
        </div>
      )}

      {phase === "done" && <Complete stages={stages.map((s) => s.id)} verified={verified} expectGpu={hw.profile === "nvidia" || hw.profile === "apple-silicon"} />}
    </StepLayout>
  );
}

/* ----------------------------------------------------------------- pieces */

function ModeChoice({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const { t } = useTranslation();
  const options: { id: Mode; icon: typeof Hand }[] = [
    { id: "manual", icon: Hand },
    { id: "auto", icon: Wand2 },
  ];
  return (
    <div className="mt-5">
      <div className="mb-2 text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{t("install.mode.title")}</div>
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={t("install.mode.title")}>
        {options.map(({ id, icon: Icon }) => {
          const on = mode === id;
          return (
            <button
              key={id}
              role="radio"
              aria-checked={on}
              onClick={() => onChange(id)}
              className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${on ? "border-accent bg-accent-soft" : "border-line bg-panel hover:bg-hover"}`}
            >
              <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${on ? "bg-accent text-accent-ink" : "bg-subtle text-ink-2"}`}>
                <Icon size={16} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2 font-semibold">
                  {t(`install.mode.${id}`)}
                  {id === "manual" && <span className="rounded bg-accent px-1.5 py-px text-[10px] font-semibold text-accent-ink">{t("install.mode.recommended")}</span>}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-2">{t(`install.mode.${id}Body`)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Meter({ n, total }: { n: number; total: number }) {
  const { t } = useTranslation();
  return (
    <div className="w-36 shrink-0 rounded-lg border border-line bg-panel px-3 py-2.5 text-center">
      <div className="text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{t("install.learned")}</div>
      <div className="tabular mt-0.5 font-mono text-2xl font-semibold text-accent">
        {n}
        <span className="text-sm font-normal text-ink-3"> / {total}</span>
      </div>
      <div className="mt-1.5">
        <ProgressBar value={n / total} />
      </div>
    </div>
  );
}

function Review({ hw, plan, dir, unsupported, vars }: { hw: HardwareInfo; plan: InstallPlan; dir: string; unsupported: boolean; vars: Record<string, unknown> }) {
  const { t } = useTranslation();
  const gpu = hw.gpu;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Section title={t("install.lesson")}>
          <ol className="divide-y divide-line">
            {plan.stages.map((s, i) => (
              <li key={s.id} className="flex items-start gap-3 px-3 py-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong font-mono text-[11px] text-ink-2">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t(`concepts.${CONCEPT[s.id]}.title`, vars)}</div>
                  <div className="text-xs text-ink-2">{t(`concepts.${CONCEPT[s.id]}.what`, vars)}</div>
                </div>
                {s.downloadBytes > 0 && <span className="shrink-0 font-mono text-[11px] text-ink-3">{formatBytes(s.downloadBytes)}</span>}
              </li>
            ))}
          </ol>
        </Section>
        <Section title={t("install.machine")}>
          <PropertyList
            rows={[
              { icon: <Monitor size={14} />, label: t(`hardware.os.${hw.os}`), value: `${hw.osVersion} · ${hw.arch}` },
              { icon: <Cpu size={14} />, label: t("hardware.cpu"), value: `${hw.cpuModel} · ${t("hardware.threads", { n: hw.cpuThreads })}` },
              { icon: <MemoryStick size={14} />, label: t("hardware.ram"), value: `${formatGB(hw.ramGB)} GB` },
              {
                icon: <Zap size={14} />,
                label: t("hardware.gpu"),
                value: gpu ? (gpu.vendor === "apple" ? `${gpu.name} · ${t("hardware.unified", { gb: formatGB(gpu.memoryGB) })}` : `${gpu.name} · ${t("hardware.vram", { gb: formatGB(gpu.memoryGB) })}`) : t("hardware.noGpu"),
              },
            ]}
          />
        </Section>
      </div>
      {hw.noteKey && (
        <div className="mt-4">
          <Notice tone={unsupported ? "bad" : "warn"} icon={<AlertTriangle size={14} />}>
            {t(hw.noteKey)}
          </Notice>
        </div>
      )}
      <p className="mt-4 text-xs text-ink-3">
        <Trans i18nKey="install.summary" values={{ size: formatBytes(plan.totalDownloadBytes), path: dir }} components={[<code className="font-mono text-ink-2" />]} />
      </p>
    </>
  );
}

function Path({ stages, status }: { stages: InstallStageId[]; status: Record<string, StageStatus> }) {
  const { t } = useTranslation();
  return (
    <ol className="flex flex-col gap-1 rounded-lg border border-line bg-panel p-1.5" aria-label={t("install.lesson")}>
      {stages.map((id, i) => {
        const st = status[id] ?? "pending";
        return (
          <li key={id} className={`flex items-center gap-2.5 rounded-md px-2 py-2 ${st === "active" ? "bg-accent-soft" : ""}`}>
            {st === "done" ? (
              <span className="flex h-6 w-6 shrink-0 animate-[node-pop_.4s_ease-out] items-center justify-center rounded-full bg-accent text-accent-ink">
                <Check size={13} strokeWidth={3} aria-hidden />
              </span>
            ) : st === "active" ? (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-accent text-accent">
                <Loader2 size={12} className="animate-spin" aria-hidden />
              </span>
            ) : st === "error" ? (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-bad font-mono text-[11px] text-bad">!</span>
            ) : (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong font-mono text-[11px] text-ink-3">{i + 1}</span>
            )}
            <div className="min-w-0">
              <div className={`truncate text-[13px] font-medium ${st === "pending" ? "text-ink-3" : st === "active" ? "text-accent-soft-ink" : ""}`}>{t(`concepts.${CONCEPT[id]}.title`)}</div>
              <div className="text-[11px] text-ink-3">{st === "done" ? t("install.learnedState") : st === "active" ? t("install.installingNow") : t("install.upNext")}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Focus({ index, total, concept, torchKind, vars, size, progress }: { index: number; total: number; concept: string; torchKind: string; vars: Record<string, unknown>; size: number; progress: { bytes: number; total: number; rate: number } | null }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [concept]);
  const variant = concept === "pytorch" ? t(`concepts.pytorch.detail${torchKind === "cuda" ? "Cuda" : torchKind === "mps" ? "Mps" : "Cpu"}`, vars) : "";
  return (
    <div className="rounded-lg border-[1.5px] border-accent bg-panel p-5">
      <div className="flex items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent-soft-ink">
          <Loader2 size={11} className="animate-spin" aria-hidden /> {t("install.installingNow")}
        </span>
        <span className="text-ink-3">{t("install.conceptOf", { n: index + 1, total })}</span>
        {size > 0 && <span className="ml-auto font-mono text-ink-3">{formatBytes(size)}</span>}
      </div>
      <h2 className="mt-3 text-xl font-semibold tracking-tight">{t(`concepts.${concept}.title`, vars)}</h2>
      <p className="mt-1 text-[15px] font-medium text-accent">{t(`concepts.${concept}.what`, vars)}</p>

      <button onClick={() => setOpen((o) => !o)} className="-ml-1 mt-3 flex h-6 items-center gap-1 rounded px-1 text-xs text-ink-2 hover:bg-hover hover:text-ink">
        {open ? <ChevronDown size={13} aria-hidden /> : <ChevronRight size={13} aria-hidden />} {open ? t("common.less") : t("common.more")}
      </button>
      {open && (
        <p className="mt-1 max-w-2xl leading-relaxed text-ink-2">
          {t(`concepts.${concept}.detail`, vars)} {variant}
        </p>
      )}

      {size > 0 && (
        <div className="mt-4">
          <ProgressBar value={progress ? progress.bytes / Math.max(1, progress.total) : 0} indeterminate={!progress} />
          <div className="mt-1.5 flex justify-between font-mono text-[11px] text-ink-3">
            <span>{t("install.progress", { done: formatBytes(progress?.bytes ?? 0), total: formatBytes(progress?.total ?? size) })}</span>
            {progress && progress.rate > 0 && <span>{t("install.speed", { speed: formatBytes(progress.rate) })}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

export function Complete({ stages, verified, expectGpu, body }: { stages: InstallStageId[]; verified: TorchCheck | null; expectGpu: boolean; body?: string }) {
  const { t } = useTranslation();
  const gpuMissing = expectGpu && verified?.device === "cpu";
  return (
    <div className="rounded-lg border-[1.5px] border-accent bg-panel p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 animate-[node-pop_.5s_ease-out] items-center justify-center rounded-full bg-accent text-accent-ink">
          <Trophy size={22} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold tracking-wide text-accent uppercase">{t("install.doneEyebrow")}</div>
          <h2 className="text-xl font-semibold tracking-tight">{t("install.doneTitle")}</h2>
          <p className="mt-1 text-ink-2">{body ?? t("install.doneBody", { n: stages.length })}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {stages.map((id) => (
              <span key={id} className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-soft-ink">
                <Award size={12} aria-hidden /> {t(`concepts.${CONCEPT[id]}.title`)}
              </span>
            ))}
          </div>
          {verified && (
            <p className="mt-3 font-mono text-xs text-ink-3">
              {verified.device === "cpu" ? t("install.verifiedCpu", { torch: verified.torchVersion }) : t("install.verified", { torch: verified.torchVersion, device: verified.deviceName })}
            </p>
          )}
          {gpuMissing && (
            <div className="mt-3">
              <Notice tone="warn" icon={<AlertTriangle size={14} />}>
                {t("install.gpuMissing")}
              </Notice>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Details({ open, onToggle, command, logs }: { open: boolean; onToggle: () => void; command: string; logs: string[] }) {
  const { t } = useTranslation();
  const logRef = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (open && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs, open]);
  return (
    <div>
      <button onClick={onToggle} className="-ml-1 flex h-6 items-center gap-1 rounded px-1 text-xs text-ink-3 hover:bg-hover hover:text-ink">
        {open ? <ChevronDown size={13} aria-hidden /> : <ChevronRight size={13} aria-hidden />}
        <Terminal size={13} aria-hidden />
        {open ? t("common.hideDetails") : t("common.showDetails")}
      </button>
      {open && (
        <div className="mt-2 overflow-hidden rounded-md border border-line bg-panel">
          {command && (
            <div className="border-b border-line px-3 py-2">
              <div className="mb-0.5 text-[11px] text-ink-3">{t("install.command")}</div>
              <pre className="font-mono text-[11px] break-all whitespace-pre-wrap">{command}</pre>
            </div>
          )}
          <pre ref={logRef} className="h-40 overflow-auto px-3 py-2 font-mono text-[11px] leading-relaxed text-ink-2">
            {logs.join("\n")}
          </pre>
        </div>
      )}
    </div>
  );
}
