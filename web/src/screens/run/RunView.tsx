// The Run flow: Download → Verify → Load → Inference lab, with live metrics on top
// and a running explanation ("What just happened") on the right.
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Check, CheckCircle2, ChevronDown, ChevronRight, Download, ExternalLink, FolderOpen, Gauge, Hand, Play, ShieldCheck, Square, Wand2, XCircle } from "lucide-react";
import { downloadCommand, generateCommand, hashCommand, modelFolder } from "@shared/commands";
import { MODELS, type ModelId } from "@shared/presets";
import {
  generate,
  listModels,
  registerModel,
  runJob,
  useHistory,
  type DownloadResult,
  type GenEvent,
  type GenStats,
  type Job,
  type LoadInfo,
  type ModelStatus,
  type Telemetry,
  type TokenEvent,
  type VerifyResult,
  type BenchResult,
} from "@/lib/api";
import { bridge } from "@/lib/bridge";
import { commandPlatform, useHandsOn, useInstallDir } from "@/lib/handsOn";
import { generateCode, loadCode } from "@/lib/codeSnippets";
import { useEngineReleased } from "@/lib/engineRelease";
import { HOSTED, WEB } from "@/lib/hosted";
import { CommandBox, Console, shellPrompt } from "@/components/Console";
import { CodePanel, HandsOn, ReleasedNotice } from "@/components/HandsOn";
import { formatBytes, formatGB } from "@/lib/format";
import { MetricsStrip } from "@/components/metrics";
import { useLearning } from "@/lib/learning";
import { ExplainPanel, type ExplainCard } from "@/components/ExplainPanel";
import { Badge, Button, Kbd, Notice, ProgressBar, PropertyList, Section, Segmented, Slider, Spinner } from "@/components/ui";

type StepId = "download" | "verify" | "load" | "lab";
const STEPS: StepId[] = ["download", "verify", "load", "lab"];

export default function RunView({ backendUrl, modelId, telemetry, onExit, onLoaded, onOpenSettings }: { backendUrl: string; modelId: ModelId; telemetry: Telemetry | null; onExit: () => void; onLoaded: () => void; onOpenSettings: () => void }) {
  const { t } = useTranslation();
  const model = MODELS.find((m) => m.id === modelId)!;
  const history = useHistory(telemetry);
  const [step, setStep] = useState<StepId | null>(null);
  const [done, setDone] = useState<Set<StepId>>(new Set());
  const [status, setStatus] = useState<ModelStatus | null>(null);
  const [dl, setDl] = useState<DownloadResult | null>(null);
  const [ver, setVer] = useState<VerifyResult | null>(null);
  const [info, setInfo] = useState<LoadInfo | null>(null);
  const [gen, setGen] = useState<GenStats | null>(null);
  const [speeds, setSpeeds] = useState<number[]>([]);
  const { learn } = useLearning();
  // A script in the console needed the memory, so the engine unloaded this model.
  const [released, clearReleased] = useEngineReleased(() => {
    setInfo(null);
    setStatus((s) => (s ? { ...s, loaded: false } : s));
    setDone((d) => {
      const n = new Set(d);
      n.delete("load");
      return n;
    });
    onLoaded();
  });

  useEffect(() => {
    listModels(backendUrl).then(async (all) => {
      const s = all.find((m) => m.id === modelId) ?? null;
      setStatus(s);
      const d = new Set<StepId>();
      if (s?.downloaded) d.add("download");
      if (s?.verified) d.add("verify");
      if (s?.loaded && backendUrl) {
        const li = (await fetch(`${backendUrl}/api/loaded`).then((r) => r.json())) as LoadInfo | null;
        if (li) {
          setInfo(li);
          d.add("load");
        }
      }
      setDone(d);
      // Steps already completed earlier still count as learned.
      if (d.has("download")) learn("modelFiles");
      if (d.has("verify")) learn("hashes");
      if (d.has("load")) learn("precision", "architecture");
      setStep(STEPS.find((x) => !d.has(x)) ?? "lab");
    });
  }, [backendUrl, modelId]);

  const complete = (s: StepId, next?: StepId) => {
    setDone((d) => new Set(d).add(s));
    if (next) setStep(next);
  };

  const deviceName = (k?: string) => t(`run.device.${k ?? "cpu"}`);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-3">
        <Button variant="ghost" size="sm" onClick={onExit}>
          <ArrowLeft size={13} aria-hidden /> {t("run.back")}
        </Button>
        <div className="h-4 w-px bg-line" />
        <span className="font-semibold">{model.displayName}</span>
        {info && <Badge tone="neutral">{`${deviceName(info.device)} · ${info.dtype}`}</Badge>}
        <ol className="ml-auto flex items-center gap-1" aria-label="Steps">
          {STEPS.map((s, i) => {
            const isDone = done.has(s);
            const reachable = isDone || STEPS.slice(0, i).every((x) => done.has(x));
            const current = s === step;
            return (
              <li key={s} className="flex items-center gap-1">
                {i > 0 && <ChevronRight size={12} className="text-ink-3" aria-hidden />}
                <button
                  disabled={!reachable}
                  onClick={() => setStep(s)}
                  aria-current={current ? "step" : undefined}
                  className={`flex h-6 items-center gap-1.5 rounded-md px-2 text-xs ${current ? "bg-selected font-medium text-ink" : reachable ? "text-ink-2 hover:bg-hover" : "text-ink-3"}`}
                >
                  {isDone ? <Check size={12} className="text-ok" aria-hidden /> : <span className="font-mono text-[10px]">{i + 1}</span>}
                  {t(`run.steps.${s}`)}
                </button>
              </li>
            );
          })}
        </ol>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-h-0 flex-col">
          <div className="shrink-0 border-b border-line px-4 py-3">
            <MetricsStrip history={history} extra={step === "lab" && speeds.length ? { label: t("run.metrics.speed"), value: `${Math.round(speeds[speeds.length - 1])}`, unit: "tok/s", values: speeds.slice(-60), max: Math.max(...speeds) * 1.2 } : undefined} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            {!step && <Spinner />}
            {step === "download" && <DownloadStep url={backendUrl} modelId={modelId} status={status} result={dl} onDone={(r) => { setDl(r); complete("download"); learn("modelFiles"); }} onNext={() => setStep("verify")} />}
            {step === "verify" && <VerifyStep url={backendUrl} modelId={modelId} result={ver} onDone={(r) => { setVer(r); if (r.ok) { complete("verify"); learn("hashes"); } }} onNext={() => setStep("load")} />}
            {step === "load" && <LoadStep url={backendUrl} modelId={modelId} status={status} info={info} telemetry={telemetry} onDone={(r) => { setInfo(r); clearReleased(); complete("load"); onLoaded(); learn("precision", "architecture"); }} onNext={() => setStep("lab")} />}
            {step === "lab" && <InferenceLab url={backendUrl} modelId={modelId} device={info?.device ?? "cpu"} released={released} onReload={() => setStep("load")} onStats={(s) => { setGen(s); complete("lab"); learn("speed", "kvCache"); }} onSpeed={(v) => setSpeeds((x) => [...x, v].slice(-120))} />}
          </div>
        </div>
        <Explanations done={done} model={model} dl={dl} status={status} info={info} gen={gen} step={step} url={backendUrl} onOpenSettings={onOpenSettings} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- download */

function fileRole(name: string): string {
  if (name.endsWith(".safetensors")) return "weights";
  if (name === "config.json") return "config";
  if (name === "generation_config.json") return "generation";
  if (/tokenizer|vocab|merges|special_tokens/.test(name)) return "tokenizer";
  return "notes";
}

function StepHeader({ icon, title, intro }: { icon: React.ReactNode; title: string; intro: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent-soft-ink" aria-hidden>
        {icon}
      </div>
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="max-w-2xl text-ink-2">{intro}</p>
      </div>
    </div>
  );
}

function useRate(job: Job | null) {
  const last = useRef<{ t: number; v: number } | null>(null);
  const [rate, setRate] = useState(0);
  useEffect(() => {
    if (!job || job.state !== "running") {
      last.current = null;
      return;
    }
    const now = performance.now();
    if (last.current && now - last.current.t > 250) {
      setRate(((job.done - last.current.v) / (now - last.current.t)) * 1000);
      last.current = { t: now, v: job.done };
    } else if (!last.current) last.current = { t: now, v: job.done };
  }, [job]);
  return rate;
}

function DownloadStep({ url, modelId, status, result, onDone, onNext }: { url: string; modelId: ModelId; status: ModelStatus | null; result: DownloadResult | null; onDone: (r: DownloadResult) => void; onNext: () => void }) {
  const { t } = useTranslation();
  const model = MODELS.find((m) => m.id === modelId)!;
  const [job, setJob] = useState<Job<DownloadResult> | null>(null);
  const rate = useRate(job);
  const start = async () => {
    const j = await runJob<DownloadResult>(url, "download", modelId, setJob);
    if (j.state === "done" && j.result) onDone(j.result);
  };
  const already = status?.downloaded && !result;
  const finished = !!result || already;
  const [mode, setMode] = useHandsOn();
  const dir = useInstallDir();
  const [checking, setChecking] = useState(false);
  const [reg, setReg] = useState<{ missing: string[]; error?: string } | null>(null);
  const lastRun = useRef(0);

  // After a download by hand: ask the engine whether every published file is now on disk.
  const checkFiles = async () => {
    setChecking(true);
    setReg(null);
    try {
      const r = await registerModel(url, modelId);
      if (r.complete) onDone({ files: r.files, totalBytes: r.totalBytes, seconds: lastRun.current, path: r.path });
      else setReg({ missing: [...r.missing, ...r.wrongSize] });
    } catch (e) {
      setReg({ missing: [], error: e instanceof Error ? e.message : String(e) });
    }
    setChecking(false);
  };

  return (
    <div>
      <StepHeader icon={<Download size={16} />} title={t("run.download.title")} intro={t("run.download.intro")} />
      <div className="-mt-2 mb-4 ml-11">
        <a href={`https://huggingface.co/${model.repo}/tree/${model.revision}`} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 font-mono text-[12px] text-accent hover:underline">
          <span className="truncate">huggingface.co/{model.repo}</span>
          <span className="shrink-0 text-ink-3">@ {model.revision.slice(0, 7)}</span>
          <ExternalLink size={11} className="shrink-0" aria-hidden />
        </a>
      </div>
      {already && (
        <Notice tone="ok" icon={<CheckCircle2 size={14} />}>
          {t("run.download.already")} {formatBytes(status!.bytes, 2)}
        </Notice>
      )}
      {!finished && !job && !HOSTED && (
        <div className="mb-3">
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "manual", label: t("handsOn.byHand"), icon: <Hand size={12} /> },
              { value: "auto", label: t("handsOn.forMe"), icon: <Wand2 size={12} /> },
            ]}
          />
        </div>
      )}
      {!finished && !job && mode === "manual" && (
        <div className="flex max-w-3xl flex-col gap-3">
          <p className="text-ink-2">{t("run.download.manualIntro")}</p>
          <CommandBox command={downloadCommand(modelId, commandPlatform())} explain={t("run.download.manualExplain")} />
          <Console
            scope="lab"
            prompt={shellPrompt("LocalLLMLab")}
            cwd={dir || undefined}
            hint={t("handsOn.hint")}
            onExit={(code, seconds) => {
              lastRun.current = seconds;
              if (code === 0) void checkFiles();
            }}
          />
          <div className="flex items-center gap-3">
            <Button onClick={checkFiles} disabled={checking}>
              {checking ? <Spinner /> : <ShieldCheck size={13} aria-hidden />} {t("run.download.check")}
            </Button>
            {checking && <span className="text-xs text-ink-3">{t("run.download.checking")}</span>}
          </div>
          {reg?.error && <Notice tone="bad" icon={<XCircle size={14} />}>{t("run.download.registerError", { msg: reg.error })}</Notice>}
          {reg && !reg.error && (
            <Notice tone="warn" icon={<XCircle size={14} />}>
              {t("run.download.missing", { n: reg.missing.length, names: reg.missing.slice(0, 6).join(", ") + (reg.missing.length > 6 ? " …" : "") })}
            </Notice>
          )}
        </div>
      )}
      {!finished && !job && mode === "auto" && (
        <Button variant="primary" onClick={start}>
          <Download size={13} aria-hidden /> {t("run.download.button", { size: formatBytes(model.sizeBytes, 2) })}
        </Button>
      )}
      {job && job.state === "running" && (
        <div className="max-w-xl">
          <ProgressBar value={job.total ? job.done / job.total : 0} indeterminate={!job.total} />
          <div className="mt-1.5 flex justify-between font-mono text-[11px] text-ink-3">
            <span>{t("run.download.progress", { done: formatBytes(job.done), total: formatBytes(job.total) })}</span>
            {rate > 0 && <span>{formatBytes(rate)}/s</span>}
          </div>
        </div>
      )}
      {job?.state === "error" && <Notice tone="bad" icon={<XCircle size={14} />}>{t("run.error", { msg: job.error })}</Notice>}
      {result && (
        <Section
          className="mt-4"
          title={t("run.download.files")}
          actions={
            WEB ? undefined : (
              <Button size="sm" variant="ghost" onClick={() => bridge.openPath(result.path)}>
                <FolderOpen size={12} aria-hidden /> {t("run.download.openFolder")}
              </Button>
            )
          }
        >
          <table className="w-full text-xs">
            <tbody className="divide-y divide-line">
              {result.files.map((f) => (
                <tr key={f.name} className={fileRole(f.name) === "weights" ? "font-medium" : ""}>
                  <td className="selectable px-3 py-1.5 font-mono text-[11px]">{f.name}</td>
                  <td className="px-3 py-1.5 text-ink-2">{t(`run.download.role.${fileRole(f.name)}`)}</td>
                  <td className="px-3 py-1.5 text-right font-mono text-[11px] text-ink-2">{formatBytes(f.size)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
      {finished && (
        <div className="mt-4">
          <Button variant="primary" onClick={onNext}>
            {t("common.continue")}
          </Button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ verify */

function VerifyStep({ url, modelId, result, onDone, onNext }: { url: string; modelId: ModelId; result: VerifyResult | null; onDone: (r: VerifyResult) => void; onNext: () => void }) {
  const { t } = useTranslation();
  const [job, setJob] = useState<Job<VerifyResult> | null>(null);
  const start = async () => {
    const j = await runJob<VerifyResult>(url, "verify", modelId, setJob);
    if (j.state === "done" && j.result) onDone(j.result);
  };
  return (
    <div>
      <StepHeader icon={<ShieldCheck size={16} />} title={t("run.verify.title")} intro={t("run.verify.intro")} />
      {!result && !job && (
        <Button variant="primary" onClick={start}>
          <ShieldCheck size={13} aria-hidden /> {t("run.verify.button")}
        </Button>
      )}
      {job?.state === "running" && (
        <div className="max-w-xl">
          <ProgressBar value={job.total ? job.done / job.total : 0} />
          <div className="mt-1.5 font-mono text-[11px] text-ink-3">{job.detail}</div>
        </div>
      )}
      {job?.state === "error" && <Notice tone="bad" icon={<XCircle size={14} />}>{t("run.error", { msg: job.error })}</Notice>}
      {result && (
        <>
          <Notice tone={result.ok ? "ok" : "bad"} icon={result.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}>
            {result.ok ? t("run.verify.ok", { n: result.files.length }) : t("run.verify.bad")}
          </Notice>
          <Section className="mt-3">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-line text-left text-[11px] text-ink-3">
                  <th className="px-3 py-1.5 font-medium">{t("run.download.files")}</th>
                  <th className="px-3 py-1.5 font-medium">{t("run.verify.algo")}</th>
                  <th className="px-3 py-1.5 font-medium">SHA</th>
                  <th className="px-3 py-1.5 text-right font-medium">{t("run.verify.match")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.files.map((f) => (
                  <tr key={f.name}>
                    <td className="selectable px-3 py-1.5 font-mono text-[11px]">{f.name}</td>
                    <td className="px-3 py-1.5 font-mono text-[11px] text-ink-2">{f.algo}</td>
                    <td className="selectable px-3 py-1.5 font-mono text-[11px] text-ink-3" title={f.actual}>
                      {f.actual.slice(0, 16)}…
                    </td>
                    <td className="px-3 py-1.5 text-right">{f.match ? <Check size={13} className="ml-auto text-ok" aria-label="match" /> : <XCircle size={13} className="ml-auto text-bad" aria-label="mismatch" />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
          {result.ok && (
            <div className="mt-4">
              <Button variant="primary" onClick={onNext}>
                {t("common.continue")}
              </Button>
            </div>
          )}
          <div className="mt-4 max-w-3xl">
            {!HOSTED && <HashYourself modelId={modelId} files={result.files} />}
          </div>
        </>
      )}
    </div>
  );
}

/** Hash the weights file with the operating system's own tool and compare with the published value. */
function HashYourself({ modelId, files }: { modelId: ModelId; files: VerifyResult["files"] }) {
  const { t } = useTranslation();
  const file = [...files].filter((f) => f.algo === "sha256" && f.expected).sort((a, b) => b.size - a.size)[0];
  const [got, setGot] = useState<string | null>(null);
  if (!file?.expected) return null;
  const expected = file.expected.toLowerCase();
  return (
    <HandsOn
      title={t("run.verify.yourself.title")}
      intro={t("run.verify.yourself.intro", { file: file.name })}
      command={hashCommand(modelId, file.name, commandPlatform())}
      explain={
        <>
          {t("run.verify.yourself.expected")} <code className="selectable font-mono break-all text-ink-2">{expected}</code>
        </>
      }
      onExit={(_code, _s, out) => {
        // certutil prints the hash on its own line (older versions with spaces); shasum puts it first.
        for (const line of out) {
          const m = line.match(/\b[0-9a-f]{64}\b/i) ?? line.replace(/\s/g, "").match(/^[0-9a-f]{64}$/i);
          if (m) return setGot(m[0].toLowerCase());
        }
        setGot("");
      }}
      after={
        got !== null && (
          <Notice tone={got === expected ? "ok" : "bad"} icon={got === expected ? <CheckCircle2 size={14} /> : <XCircle size={14} />}>
            {got === expected ? t("run.verify.yourself.match") : got ? t("run.verify.yourself.mismatch") : t("run.verify.yourself.noHash")}
          </Notice>
        )
      }
    />
  );
}

/* -------------------------------------------------------------------- load */

function LoadStep({ url, modelId, status, info, telemetry, onDone, onNext }: { url: string; modelId: ModelId; status: ModelStatus | null; info: LoadInfo | null; telemetry: Telemetry | null; onDone: (r: LoadInfo) => void; onNext: () => void }) {
  const { t } = useTranslation();
  const [job, setJob] = useState<Job<LoadInfo> | null>(null);
  const [bench, setBench] = useState<Job<BenchResult> | null>(null);
  const start = async () => {
    const j = await runJob<LoadInfo>(url, "load", modelId, setJob);
    if (j.state === "done" && j.result) onDone(j.result);
  };
  const phases = ["tokenizer", "weights", "device"];
  const currentPhase = job?.state === "running" ? phases.indexOf(job.detail) : -1;
  const onGpu = telemetry?.gpu != null;

  return (
    <div>
      <StepHeader icon={<Gauge size={16} />} title={t("run.load.title")} intro={onGpu ? t("run.load.introGpu") : t("run.load.introCpu")} />
      {!info && !job && (
        <Button variant="primary" onClick={start}>
          <Play size={13} aria-hidden /> {t("run.load.button")}
        </Button>
      )}
      {job?.state === "running" && (
        <ul className="flex max-w-sm flex-col gap-1">
          {phases.map((p, i) => (
            <li key={p} className={`flex h-7 items-center gap-2 ${i > currentPhase ? "text-ink-3" : ""}`}>
              {i < currentPhase ? <CheckCircle2 size={14} className="text-ok" aria-hidden /> : i === currentPhase ? <Spinner className="text-accent" /> : <span className="w-3.5" />}
              {t(`run.load.phase.${p}`, { device: t(`run.device.${onGpu ? "cuda" : "cpu"}`) })}
            </li>
          ))}
        </ul>
      )}
      {job?.state === "error" && <Notice tone="bad" icon={<XCircle size={14} />}>{t("run.error", { msg: job.error })}</Notice>}
      {info && (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          <MemorySection info={info} telemetry={telemetry} />
          <Section title={t("run.load.arch")}>
            <PropertyList
              rows={[
                { label: t("run.load.params"), value: `${(info.params / 1e6).toFixed(0)} M` },
                { label: t("run.load.layers"), value: info.layers },
                { label: t("run.load.hidden"), value: info.hiddenSize },
                { label: t("run.load.heads"), value: `${info.heads} (KV ${info.kvHeads})` },
                { label: t("run.load.vocab"), value: info.vocabSize.toLocaleString() },
                { label: t("run.load.context"), value: `${info.contextLength.toLocaleString()} tokens` },
                { label: t("run.load.precision"), value: `${info.dtype} · ${info.bytesPerParam} B/param` },
                { label: t("run.load.timing"), value: `${(info.seconds.tokenizer + info.seconds.readWeights + info.seconds.toDevice).toFixed(1)} s` },
              ]}
            />
          </Section>
        </div>
      )}
      {info && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={onNext}>
            {t("run.load.continue")}
          </Button>
          <Button disabled={bench?.state === "running"} onClick={() => runJob<BenchResult>(url, "benchmark", modelId, setBench)}>
            {bench?.state === "running" ? <Spinner /> : <Gauge size={13} aria-hidden />} {bench?.state === "running" ? t("run.load.benchRunning") : t("run.load.bench")}
          </Button>
          {bench?.state === "done" && bench.result && <span className="text-xs text-ok">{t("run.load.benchResult", { tps: bench.result.tokensPerSec })}</span>}
        </div>
      )}
      <div className="mt-4 max-w-3xl">
        <CodePanel
          intro={t("run.load.codeIntro")}
          code={loadCode({
            folder: status?.path ?? modelFolder(modelId, commandPlatform()),
            device: info?.device ?? (onGpu ? "cuda" : "cpu"),
            dtype: info?.dtype ?? (onGpu ? "bfloat16" : "float32"),
          })}
        />
      </div>
    </div>
  );
}

function MemorySection({ info, telemetry }: { info: LoadInfo; telemetry: Telemetry | null }) {
  const { t } = useTranslation();
  const gpu = info.device === "cuda" && telemetry?.gpu;
  const totalGB = gpu ? telemetry!.gpu!.vram_total_gb : (telemetry?.ram_total_gb ?? 16);
  const usedGB = gpu ? telemetry!.gpu!.vram_used_gb : (telemetry?.ram_used_gb ?? 0);
  const weightsGB = info.weightBytes / 1024 ** 3;
  const otherGB = Math.max(0, usedGB - weightsGB);
  const pct = (gb: number) => `${Math.max(0.5, (gb / totalGB) * 100)}%`;
  return (
    <Section title={`${t("run.load.memory")} · ${gpu ? t("run.metrics.vram") : t("run.metrics.ram")}`}>
      <div className="px-3 py-3">
        <div className="flex h-3 overflow-hidden rounded-sm bg-selected">
          <div style={{ width: pct(weightsGB) }} className="bg-accent" />
          <div style={{ width: pct(otherGB) }} className="bg-ink-3/60" />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <Legend color="bg-accent" label={t("run.load.weights")} value={`${formatGB(weightsGB)} GB`} />
          <Legend color="bg-ink-3/60" label={t("run.load.runtime")} value={`${formatGB(otherGB)} GB`} />
          <Legend color="bg-selected" label={t("run.load.free")} value={`${formatGB(Math.max(0, totalGB - usedGB))} GB`} />
        </div>
        <p className="mt-2 font-mono text-[11px] text-ink-3">
          file {formatBytes(info.fileBytes, 2)} → {info.dtype} {formatBytes(info.weightBytes, 2)}
        </p>
      </div>
    </Section>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-sm ${color}`} aria-hidden />
      <span className="text-ink-2">{label}</span>
      <span className="font-mono text-[11px]">{value}</span>
    </span>
  );
}

/* ----------------------------------------------------------- inference lab */

function visible(s: string) {
  return s.replace(/ /g, "·").replace(/\n/g, "⏎").replace(/\t/g, "⇥") || "∅";
}

function InferenceLab({ url, modelId, device, released, onReload, onStats, onSpeed }: { url: string; modelId: ModelId; device: string; released: boolean; onReload: () => void; onStats: (s: GenStats) => void; onSpeed: (tps: number) => void }) {
  const { t } = useTranslation();
  const [prompt, setPrompt] = useState(() => t("run.lab.defaultPrompt"));
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(128);
  const [running, setRunning] = useState(false);
  const [tokens, setTokens] = useState<TokenEvent[]>([]);
  const [promptTokens, setPromptTokens] = useState<string[]>([]);
  const [stats, setStats] = useState<GenStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [usedTemp, setUsedTemp] = useState(0.7);
  const [showPrompt, setShowPrompt] = useState(false);
  const { learn } = useLearning();
  const stopRef = useRef<(() => void) | null>(null);

  const run = () => {
    if (!prompt.trim()) return;
    setTokens([]);
    setStats(null);
    setError(null);
    setSelected(null);
    setRunning(true);
    setUsedTemp(temperature);
    stopRef.current = generate(url, { prompt, temperature, maxNewTokens: maxTokens, seed: null }, (e: GenEvent) => {
      if (e.type === "start") setPromptTokens(e.promptTokens);
      else if (e.type === "token") {
        setTokens((x) => [...x, e]);
        if (e.ms > 0) onSpeed(1000 / e.ms);
      } else if (e.type === "done") {
        setStats(e.stats);
        setRunning(false);
        onStats(e.stats);
      } else if (e.type === "error") {
        setError(e.message);
        setRunning(false);
      }
    });
  };

  const sel = selected != null ? tokens[selected] : null;

  return (
    <div className="flex flex-col gap-3">
      {released && <ReleasedNotice onReload={onReload} />}
      <div className="rounded-lg border border-line bg-panel">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !running) run();
          }}
          placeholder={t("run.lab.placeholder")}
          rows={2}
          className="block w-full resize-none bg-transparent px-3 py-2 outline-none"
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-3 py-2 text-xs">
          <div className="flex items-center gap-2" title={t("run.lab.greedy")}>
            <span className="text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{t("run.lab.temperature")}</span>
            <Slider label={t("run.lab.temperature")} min={0} max={2} step={0.1} value={temperature} onChange={(v) => { setTemperature(v); learn("temperature"); }} className="w-28" />
            <span className="tabular w-7 rounded bg-subtle text-center font-mono text-[11px]">{temperature.toFixed(1)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{t("run.lab.maxTokens")}</span>
            <Segmented size="sm" value={maxTokens} onChange={setMaxTokens} options={[64, 128, 256, 512].map((n) => ({ value: n, label: <span className="font-mono">{n}</span> }))} />
          </div>
          <div className="ml-auto">
            {running ? (
              <Button onClick={() => stopRef.current?.()}>
                <Square size={11} aria-hidden /> {t("run.lab.stop")}
              </Button>
            ) : (
              <Button variant="primary" onClick={run} disabled={!prompt.trim() || released}>
                <Play size={12} aria-hidden /> {t("run.lab.generate")}
                <Kbd>Ctrl ↵</Kbd>
              </Button>
            )}
          </div>
        </div>
      </div>

      {error && <Notice tone="bad" icon={<XCircle size={14} />}>{t("run.error", { msg: error })}</Notice>}

      <div className="grid grid-cols-1 gap-3 2xl:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_260px]">
        <Section
          title={tokens.length ? `${tokens.filter((x) => !x.special).length} tokens` : t("run.lab.title")}
          actions={running ? <Spinner className="text-accent" /> : tokens.length ? <span className="text-[11px] text-ink-3">{t("run.lab.clickHint")}</span> : null}
        >
          <div className="min-h-28 px-3 py-3 text-[14px] leading-7 whitespace-pre-wrap">
            {tokens.length === 0 && !running && <span className="text-[13px] text-ink-3">{t("run.lab.empty")}</span>}
            {tokens.map((tok, i) =>
              tok.special ? (
                <button key={i} onClick={() => { setSelected(i); learn("sampling"); }} className={`mx-0.5 rounded px-1 align-middle text-[10px] ${selected === i ? "bg-accent text-accent-ink" : "bg-subtle text-ink-3"}`}>
                  {t("run.lab.endToken")}
                </button>
              ) : (
                <span
                  key={i}
                  role="button"
                  tabIndex={0}
                  onClick={() => { setSelected(i); learn("sampling"); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { setSelected(i); learn("sampling"); } }}
                  title={`${(tok.prob * 100).toFixed(1)}%`}
                  // Unlikely picks (sampled with < 20% probability) get a dotted underline.
                  className={`rounded-sm ${selected === i ? "bg-accent text-accent-ink" : "hover:bg-selected"} ${tok.prob < 0.2 && selected !== i ? "underline decoration-warn decoration-dotted underline-offset-4" : ""}`}
                >
                  {tok.text || "​"}
                </span>
              )
            )}
          </div>
          {stats && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-3 py-2 text-xs">
              <Stat label={t("run.lab.stat.prompt")} value={stats.promptTokens} />
              <Stat label={t("run.lab.stat.new")} value={stats.newTokens} />
              <Stat label={t("run.lab.stat.ttft")} value={`${Math.round(stats.ttftMs)} ms`} />
              <Stat label={t("run.lab.stat.speed")} value={stats.tokensPerSec ? `${stats.tokensPerSec} tok/s` : "—"} />
              <Stat label={t("run.lab.stat.kv")} value={formatBytes(stats.kvCacheBytes)} />
            </div>
          )}
        </Section>

        <Inspector token={sel} index={selected} usedTemp={usedTemp} />
      </div>

      {promptTokens.length > 0 && (
        <div>
          <button onClick={() => { setShowPrompt((s) => !s); learn("tokens"); }} className="-ml-1 flex h-6 items-center gap-1 rounded px-1 text-xs text-ink-2 hover:bg-hover hover:text-ink">
            {showPrompt ? <ChevronDown size={13} aria-hidden /> : <ChevronRight size={13} aria-hidden />}
            {t("run.lab.promptView")} · {promptTokens.length} tokens
          </button>
          {showPrompt && (
            <div className="mt-1 rounded-md border border-line bg-panel px-3 py-2">
              <p className="mb-2 text-xs text-ink-3">{t("run.lab.promptHint")}</p>
              <div className="flex flex-wrap gap-0.5 font-mono text-[11px]">
                {promptTokens.map((p, i) => (
                  <span key={i} className={`rounded px-1 py-px ${/^<\|.*\|>$|^<.*>$/.test(p) ? "bg-accent-soft text-accent-soft-ink" : "bg-subtle"}`}>
                    {visible(p)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <CodePanel intro={t("run.lab.codeIntro")} code={generateCode({ prompt, temperature, maxTokens, device })} />
      <HandsOn
        title={t("run.lab.yourself.title")}
        intro={t("run.lab.yourself.intro")}
        command={generateCommand(modelId, prompt, commandPlatform(), temperature, Math.min(maxTokens, 128))}
        explain={t("run.lab.yourself.explain")}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <span className="whitespace-nowrap">
      <span className="text-ink-3">{label}</span> <span className="font-mono text-[11px]">{value}</span>
    </span>
  );
}

function Inspector({ token, index, usedTemp }: { token: TokenEvent | null; index: number | null; usedTemp: number }) {
  const { t } = useTranslation();
  const [whatIf, setWhatIf] = useState<number | null>(null);
  const { learn } = useLearning();
  useEffect(() => setWhatIf(null), [index]);
  const temp = whatIf ?? (usedTemp || 1);
  const probs = useMemo(() => {
    if (!token) return [];
    if (whatIf == null) return token.top.map((c) => c.prob);
    const ex = token.top.map((c) => Math.exp(c.logit / Math.max(0.05, temp)));
    const s = ex.reduce((a, b) => a + b, 0);
    return ex.map((e) => e / s);
  }, [token, whatIf, temp]);

  if (!token) {
    return (
      <Section title={t("run.lab.candidates")}>
        <p className="px-3 py-3 text-xs text-ink-3">{t("run.lab.empty")}</p>
      </Section>
    );
  }
  const max = Math.max(...probs, 0.0001);
  return (
    <Section title={t("run.lab.inspector", { n: (index ?? 0) + 1 })} actions={<span className="font-mono text-[11px] text-ink-3">{Math.round(token.ms)} ms</span>}>
      <ul className="px-3 py-2">
        {token.top.map((c, i) => {
          const chosen = c.id === token.id;
          return (
            <li key={i} className="flex h-6 items-center gap-2 text-xs">
              <span className={`w-24 shrink-0 truncate font-mono text-[11px] ${chosen ? "font-semibold text-accent" : ""}`} title={c.text}>
                {visible(c.text)}
              </span>
              <span className="h-2 flex-1 overflow-hidden rounded-sm bg-selected">
                <span className={`block h-full ${chosen ? "bg-accent" : "bg-ink-3/50"}`} style={{ width: `${(probs[i] / max) * 100}%` }} />
              </span>
              <span className="w-11 text-right font-mono text-[11px] tabular-nums">{probs[i] < 0.001 ? "<0.1%" : `${(probs[i] * 100).toFixed(1)}%`}</span>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-line px-3 py-2 text-xs">
        <label className="flex items-center gap-2">
          <span className="text-ink-2">{t("run.lab.whatIf")}</span>
          <Slider label={t("run.lab.whatIf")} min={0.1} max={2} step={0.1} value={temp} onChange={(v) => { setWhatIf(v); learn("temperature"); }} className="min-w-0 flex-1" />
          <span className="w-6 font-mono">{temp.toFixed(1)}</span>
        </label>
        {whatIf != null && <p className="mt-1 text-[11px] text-ink-3">{t("run.lab.whatIfNote")}</p>}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------ explanations */

function Explanations({ done, model, dl, status, info, gen, step, url, onOpenSettings }: { done: Set<StepId>; model: (typeof MODELS)[number]; dl: DownloadResult | null; status: ModelStatus | null; info: LoadInfo | null; gen: GenStats | null; step: StepId | null; url: string; onOpenSettings: () => void }) {
  const { t } = useTranslation();
  // Each explanation is a one-line lead plus an optional detail the user can expand.
  const ex = (key: string, vars: Record<string, unknown> = {}) => ({ lead: t(`${key}.lead`, vars), detail: t(`${key}.detail`, vars) });
  const cards: ExplainCard[] = [];
  if (done.has("download")) {
    cards.push({
      id: "download",
      title: t("run.steps.download"),
      // Downloaded in this session: include the time. Already on disk: just the size.
      ...ex(dl ? "run.explain.download" : "run.explain.downloadOnDisk", {
        params: `${(model.params / 1e6).toFixed(0)} M`,
        size: formatBytes(dl?.totalBytes ?? status?.bytes ?? model.sizeBytes, 2),
        seconds: dl?.seconds,
      }),
    });
  }
  if (done.has("verify")) cards.push({ id: "verify", title: t("run.steps.verify"), ...ex("run.explain.verify") });
  if (info) {
    cards.push({
      id: "load",
      title: t("run.steps.load"),
      ...ex("run.explain.load", {
        fileBytes: Math.round(info.fileBytes / info.params),
        device: t(`run.device.${info.device}`),
        dtype: info.dtype,
        bytes: info.bytesPerParam,
        weights: formatBytes(info.weightBytes, 2),
        layers: info.layers,
        hidden: info.hiddenSize,
        vocab: info.vocabSize.toLocaleString(),
      }),
    });
  }
  if (gen) {
    cards.push({
      id: "lab",
      title: t("run.steps.lab"),
      ...ex("run.explain.lab", { tokens: gen.newTokens, tps: gen.tokensPerSec ?? "—", ttft: Math.round(gen.ttftMs), prompt: gen.promptTokens, kv: formatBytes(gen.kvCacheBytes) }),
    });
  }
  if (step === "lab") cards.push({ id: "temp", title: t("run.lab.temperature"), ...ex("run.explain.temperature") });

  return <ExplainPanel title={t("run.explain.title")} empty={t("run.explain.pending")} cards={cards} url={url} context={{ view: "run", step, model: model.id }} onOpenSettings={onOpenSettings} />;
}
