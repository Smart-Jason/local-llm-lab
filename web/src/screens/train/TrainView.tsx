// The Train flow: Model → Dataset → Train (live loss, samples) → Compare (adapter off vs on).
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Check, CheckCircle2, ChevronRight, Circle, Database, FlaskConical, GitCompareArrows, Play, Square, XCircle } from "lucide-react";
import { MODELS, trainSecondsPerToken, type ModelId } from "@shared/presets";
import {
  generate,
  getSystem,
  listDatasets,
  listModels,
  runJob,
  startTraining,
  stopTraining,
  trainState,
  useHistory,
  type DatasetInfo,
  type Job,
  type ModelStatus,
  type SystemInfo,
  type Telemetry,
  type TrainRun,
} from "@/lib/api";
import { formatBytes } from "@/lib/format";
import { ExplainPanel, type ExplainCard } from "@/components/ExplainPanel";
import { LossChart } from "@/components/LossChart";
import { MetricsStrip } from "@/components/metrics";
import { useLearning } from "@/lib/learning";
import { trainCommand } from "@shared/commands";
import { commandPlatform } from "@/lib/handsOn";
import { trainCode } from "@/lib/codeSnippets";
import { CodePanel, HandsOn, ReleasedNotice } from "@/components/HandsOn";
import { useEngineReleased } from "@/lib/engineRelease";
import { Badge, Button, Notice, ProgressBar, Section, Segmented, Spinner } from "@/components/ui";

type StepId = "model" | "dataset" | "train" | "compare";
const STEPS: StepId[] = ["model", "dataset", "train", "compare"];

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
const human = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n.toLocaleString());

export default function TrainView({ backendUrl, modelId, telemetry, onExit, onLoaded, onOpenSettings }: { backendUrl: string; modelId: ModelId; telemetry: Telemetry | null; onExit: () => void; onLoaded: () => void; onOpenSettings: () => void }) {
  const { t } = useTranslation();
  const model = MODELS.find((m) => m.id === modelId)!;
  const history = useHistory(telemetry);
  const [step, setStep] = useState<StepId>("model");
  const [status, setStatus] = useState<ModelStatus | null>(null);
  const [system, setSystem] = useState<SystemInfo | null>(null);
  const [datasets, setDatasets] = useState<DatasetInfo[]>([]);
  const [datasetId, setDatasetId] = useState<string | null>(null);
  const [run, setRun] = useState<TrainRun | null>(null);
  const { learn } = useLearning();
  useEffect(() => {
    if (run?.trainableParams) learn("lora");
    if (run && run.steps.length >= 10) learn("loss");
    if (run?.status === "done") learn("evaluation");
  }, [run, learn]);

  // A script in the console needed the memory, so the engine unloaded the model.
  const [released, clearReleased] = useEngineReleased(() => {
    void refresh();
    onLoaded();
  });

  const refresh = () =>
    listModels(backendUrl).then((all) => {
      const s = all.find((m) => m.id === modelId) ?? null;
      setStatus(s);
      return s;
    });

  useEffect(() => {
    refresh().then((s) => s?.loaded && setStep("dataset"));
    getSystem(backendUrl).then(setSystem, () => {});
    listDatasets(backendUrl).then((ds) => {
      setDatasets(ds);
      const fit = ds.find((d) => model.languages === "multi" || d.language === "en");
      setDatasetId(fit?.id ?? null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendUrl, modelId]);

  // Poll the running job; only fetch step records we don't have yet.
  const active = run && (run.status === "preparing" || run.status === "running");
  useEffect(() => {
    if (!active) return;
    const id = setInterval(async () => {
      const have = run!.steps.length;
      const s = await trainState(backendUrl, have);
      if (s) setRun((r) => (r ? { ...s, steps: [...r.steps, ...s.steps] } : s));
    }, 700);
    return () => clearInterval(id);
  }, [active, backendUrl, run]);

  const done: Record<StepId, boolean> = {
    model: !!status?.loaded,
    dataset: !!run,
    train: run?.status === "done" || run?.status === "stopped",
    compare: false,
  };
  const dataset = datasets.find((d) => d.id === datasetId) ?? null;
  const device = (run?.device || system?.kind || "cpu") as "cuda" | "mps" | "cpu";
  const deviceName = t(`run.device.${device}`);
  const last = run?.steps[run.steps.length - 1];

  // Each explanation is a one-line lead plus an optional detail the user can expand.
  const ex = (key: string, vars: Record<string, unknown> = {}) => ({ lead: t(`${key}.lead`, vars), detail: t(`${key}.detail`, vars) });
  const cards: ExplainCard[] = [];
  if (status?.loaded) cards.push({ id: "model", title: t("train.steps.model"), ...ex("train.explain.model", { model: model.displayName, device: deviceName }) });
  if (dataset && step !== "model") cards.push({ id: "dataset", title: t("train.steps.dataset"), ...ex("train.explain.dataset", { rows: dataset.trainRows }) });
  if (run && run.trainableParams) {
    cards.push({ id: "lora", title: "LoRA", ...ex("train.explain.lora", { total: human(run.totalParams), trainable: human(run.trainableParams), pct: pct(run.trainableParams / run.totalParams) }) });
  }
  if (run && last) {
    const tokens = Math.round((last.tokensPerSec * last.ms) / 1000);
    cards.push({ id: "speed", title: t("train.live.stats.speed"), ...ex("train.explain.speed", { tokens, ms: Math.round(last.ms), tps: Math.round(last.tokensPerSec), device: deviceName }) });
  }
  const first = run?.evals[0];
  const final = run?.evals.find((e) => e.final);
  if (first && final) {
    cards.push({ id: "loss", title: t("train.live.loss"), ...ex("train.explain.loss", { from: first.loss.toFixed(2), to: final.loss.toFixed(2), pplFrom: first.perplexity, pplTo: final.perplexity }) });
    cards.push({ id: "adapter", title: t("train.steps.compare"), ...ex("train.explain.adapter", { size: formatBytes(run!.adapterBytes, 1) }) });
  }

  const lossSeries = run?.steps.map((s) => s.loss) ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-3">
        <Button variant="ghost" size="sm" onClick={onExit}>
          <ArrowLeft size={13} aria-hidden /> {t("run.back")}
        </Button>
        <div className="h-4 w-px bg-line" />
        <FlaskConical size={14} className="text-accent" aria-hidden />
        <span className="font-semibold">{model.displayName}</span>
        {status?.loaded && <Badge tone="neutral">{deviceName}</Badge>}
        <ol className="ml-auto flex items-center gap-1" aria-label="Steps">
          {STEPS.map((s, i) => {
            const reachable = STEPS.slice(0, i).every((x) => done[x]) || done[s];
            return (
              <li key={s} className="flex items-center gap-1">
                {i > 0 && <ChevronRight size={12} className="text-ink-3" aria-hidden />}
                <button
                  disabled={!reachable || !!active}
                  onClick={() => setStep(s)}
                  aria-current={s === step ? "step" : undefined}
                  className={`flex h-6 items-center gap-1.5 rounded-md px-2 text-xs ${s === step ? "bg-selected font-medium text-ink" : reachable ? "text-ink-2 hover:bg-hover" : "text-ink-3"}`}
                >
                  {done[s] ? <Check size={12} className="text-ok" aria-hidden /> : <span className="font-mono text-[10px]">{i + 1}</span>}
                  {t(`train.steps.${s}`)}
                </button>
              </li>
            );
          })}
        </ol>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-h-0 flex-col">
          <div className="shrink-0 border-b border-line px-4 py-3">
            <MetricsStrip
              history={history}
              extra={lossSeries.length ? { label: t("train.live.loss"), value: lossSeries[lossSeries.length - 1].toFixed(2), values: lossSeries.slice(-80), max: Math.max(...lossSeries) * 1.1 } : undefined}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            {step === "model" && (
              <ModelStep
                url={backendUrl}
                modelId={modelId}
                status={status}
                deviceName={deviceName}
                onReady={async () => {
                  await refresh();
                  clearReleased();
                  onLoaded();
                  setStep("dataset");
                }}
              />
            )}
            {step === "dataset" && <DatasetStep datasets={datasets} selected={datasetId} onSelect={setDatasetId} englishOnly={model.languages === "en"} onNext={() => { learn("dataset"); setStep("train"); }} />}
            {step === "train" && dataset && (
              <TrainStep
                modelId={modelId}
                url={backendUrl}
                dataset={dataset}
                run={run}
                released={released}
                onReload={() => setStep("model")}
                estimate={(steps, batch) => (system ? Math.max(1, Math.round((steps * batch * 55 * trainSecondsPerToken(model, { kind: system.kind, memoryGB: system.memoryGB, cpuThreads: system.cpuThreads }) * 1.2) / 60)) : null)}
                onStart={setRun}
                onCompare={() => setStep("compare")}
              />
            )}
            {step === "compare" && run && dataset && <CompareStep url={backendUrl} run={run} dataset={dataset} onAgain={() => { setRun(null); setStep("train"); }} />}
          </div>
        </div>
        <ExplainPanel title={t("run.explain.title")} empty={t("run.explain.pending")} cards={cards} url={backendUrl} context={{ view: "train", step, model: modelId, dataset: datasetId, trainingStatus: run?.status }} onOpenSettings={onOpenSettings} />
      </div>
    </div>
  );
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

/* ------------------------------------------------------------------- model */

function ModelStep({ url, modelId, status, deviceName, onReady }: { url: string; modelId: ModelId; status: ModelStatus | null; deviceName: string; onReady: () => void }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState<{ kind: string; job: Job } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState<Set<string>>(new Set());
  const needed = ["download", "verify", "load"] as const;
  const isDone = (k: string) => finished.has(k) || (k === "download" && status?.downloaded) || (k === "verify" && status?.verified) || (k === "load" && status?.loaded);

  const prepare = async () => {
    setError(null);
    for (const kind of needed) {
      if (isDone(kind)) continue;
      const j = await runJob(url, kind, modelId, (job) => setCurrent({ kind, job }));
      if (j.state !== "done") {
        setError(j.error ?? "error");
        return;
      }
      setFinished((f) => new Set(f).add(kind));
    }
    setCurrent(null);
    onReady();
  };

  return (
    <div>
      <StepHeader icon={<FlaskConical size={16} />} title={t("train.model.title")} intro={t("train.model.intro")} />
      <Section className="max-w-md">
        <ul className="divide-y divide-line">
          {needed.map((k) => {
            const running = current?.kind === k && current.job.state === "running";
            return (
              <li key={k} className="flex h-9 items-center gap-2.5 px-3">
                {isDone(k) ? <CheckCircle2 size={14} className="text-ok" aria-hidden /> : running ? <Spinner className="text-accent" /> : <Circle size={14} className="text-ink-3" aria-hidden />}
                <span className={isDone(k) || running ? "" : "text-ink-3"}>{t(`train.model.job.${k}`)}</span>
                {running && current.job.total > 0 && <span className="ml-auto w-32"><ProgressBar value={current.job.done / current.job.total} /></span>}
              </li>
            );
          })}
        </ul>
      </Section>
      {error && <div className="mt-3 max-w-md"><Notice tone="bad" icon={<XCircle size={14} />}>{t("run.error", { msg: error })}</Notice></div>}
      <div className="mt-4">
        {status?.loaded ? (
          <div className="flex items-center gap-3">
            <span className="text-xs text-ok">{t("train.model.ready", { device: deviceName })}</span>
            <Button variant="primary" onClick={onReady}>{t("common.continue")}</Button>
          </div>
        ) : (
          <Button variant="primary" onClick={prepare} disabled={!!current}>
            <Play size={12} aria-hidden /> {t("train.model.prepare")}
          </Button>
        )}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- dataset */

function DatasetStep({ datasets, selected, onSelect, englishOnly, onNext }: { datasets: DatasetInfo[]; selected: string | null; onSelect: (id: string) => void; englishOnly: boolean; onNext: () => void }) {
  const { t, i18n } = useTranslation();
  const ds = datasets.find((d) => d.id === selected);
  return (
    <div>
      <StepHeader icon={<Database size={16} />} title={t("train.dataset.title")} intro={t("train.dataset.intro")} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[260px_minmax(0,1fr)]">
        <div role="radiogroup" className="flex flex-col gap-2">
          {datasets.map((d) => {
            const blocked = englishOnly && d.language !== "en";
            const on = d.id === selected;
            return (
              <button
                key={d.id}
                role="radio"
                aria-checked={on}
                disabled={blocked}
                onClick={() => onSelect(d.id)}
                className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${on ? "border-accent bg-accent-soft" : "border-line bg-panel hover:border-line-strong"} disabled:opacity-50`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{d.name?.[i18n.language] ?? d.name?.en ?? d.id}</span>
                  <Badge tone="neutral">{d.language === "en" ? "EN" : "中文"}</Badge>
                </div>
                <div className="mt-0.5 text-xs text-ink-2">{t("train.dataset.rows", { train: d.trainRows, test: d.testRows })}</div>
                {blocked && <div className="mt-1 text-[11px] text-warn">{t("train.dataset.englishOnly")}</div>}
              </button>
            );
          })}
        </div>
        {ds && (
          <div className="flex min-w-0 flex-col gap-2">
          {ds.quality && (
            <div className="rounded-md border border-line bg-panel px-3 py-2 text-xs text-ink-2">
              {t("train.dataset.synthetic", { kept: ds.quality.kept, generated: ds.quality.generated, used: ds.quality.used })}
            </div>
          )}
          <Section title={t("train.dataset.examples")} actions={<span className="selectable font-mono text-[11px] text-ink-3">{ds.source} · {ds.license}</span>}>
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-line text-left text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">
                  <th className="w-1/2 px-3 py-1.5">{t("train.dataset.prompt")}</th>
                  <th className="px-3 py-1.5">{t("train.dataset.answer")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ds.examples.map((e, i) => (
                  <tr key={i} className="align-top">
                    <td className="selectable px-3 py-2 text-ink-2">{e.prompt}</td>
                    <td className="selectable px-3 py-2 whitespace-pre-line">{e.response}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
          </div>
        )}
      </div>
      <div className="mt-4">
        <Button variant="primary" disabled={!ds} onClick={onNext}>{t("train.dataset.continue")}</Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- train */

function TrainStep({ modelId, url, dataset, run, released, onReload, estimate, onStart, onCompare }: { modelId: ModelId; url: string; dataset: DatasetInfo; run: TrainRun | null; released: boolean; onReload: () => void; estimate: (steps: number, batch: number) => number | null; onStart: (r: TrainRun) => void; onCompare: () => void }) {
  const { t } = useTranslation();
  const [steps, setSteps] = useState(100);
  const [lr, setLr] = useState(2e-4);
  const [rank, setRank] = useState(8);
  const [batch, setBatch] = useState(8);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setError(null);
    try {
      onStart(await startTraining(url, { datasetId: dataset.id, steps, learningRate: lr, rank, batchSize: batch }));
    } catch (e) {
      setError(String(e));
    }
  };

  if (!run) {
    const minutes = estimate(steps, batch);
    return (
      <div>
        <StepHeader icon={<FlaskConical size={16} />} title={t("train.config.title")} intro={t("train.config.intro")} />
        <Section className="max-w-2xl">
          <div className="divide-y divide-line">
            <ConfigRow label={t("train.config.steps")} hint={t("train.config.stepsHint")}>
              <Segmented value={steps} onChange={setSteps} options={[50, 100, 200].map((v) => ({ value: v, label: <span className="font-mono">{v}</span> }))} />
            </ConfigRow>
            <ConfigRow label={t("train.config.lr")} hint={t("train.config.lrHint")}>
              <Segmented value={lr} onChange={setLr} options={[1e-4, 2e-4, 5e-4].map((v) => ({ value: v, label: <span className="font-mono">{v.toExponential(0)}</span> }))} />
            </ConfigRow>
            <ConfigRow label={t("train.config.rank")} hint={t("train.config.rankHint")}>
              <Segmented value={rank} onChange={setRank} options={[4, 8, 16].map((v) => ({ value: v, label: <span className="font-mono">{v}</span> }))} />
            </ConfigRow>
            <ConfigRow label={t("train.config.batch")} hint={t("train.config.batchHint")}>
              <Segmented value={batch} onChange={setBatch} options={[4, 8].map((v) => ({ value: v, label: <span className="font-mono">{v}</span> }))} />
            </ConfigRow>
          </div>
          <div className="border-t border-line bg-subtle/50 px-3 py-2 text-xs text-ink-2">{t("train.config.summary", { min: minutes ?? "?", pct: rank === 4 ? "0.1%" : rank === 8 ? "0.2–0.7%" : "0.4–1.4%" })}</div>
        </Section>
        {error && <div className="mt-3 max-w-2xl"><Notice tone="bad" icon={<XCircle size={14} />}>{t("train.live.error", { msg: error })}</Notice></div>}
        {released && <div className="mt-3 max-w-2xl"><ReleasedNotice onReload={onReload} /></div>}
        <div className="mt-4">
          <Button variant="primary" size="lg" onClick={start} disabled={released}>
            <Play size={13} aria-hidden /> {t("train.config.start")}
          </Button>
        </div>
        <div className="mt-6 flex max-w-2xl flex-col gap-3">
          <CodePanel intro={t("train.config.codeIntro")} code={trainCode({ dataset: dataset.id, steps, lr, rank, batch })} />
          <HandsOn
            title={t("train.yourself.title")}
            intro={t("train.yourself.intro")}
            command={trainCommand(modelId, dataset.id, commandPlatform(), { steps, lr, rank, batch })}
            explain={t("train.yourself.explain")}
          />
        </div>
      </div>
    );
  }

  const total = run.config.steps;
  const last = run.steps[run.steps.length - 1];
  const avgMs = run.steps.length ? run.steps.slice(-10).reduce((a, s) => a + s.ms, 0) / Math.min(10, run.steps.length) : 0;
  const remaining = Math.max(0, total - run.steps.length) * avgMs;
  const running = run.status === "preparing" || run.status === "running";
  const first = run.evals[0];
  const final = run.evals.find((e) => e.final);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs">
            {running && <Spinner className="text-accent" />}
            <span className="font-medium">{t(`train.live.phase.${run.phase}`, { defaultValue: run.phase })}</span>
            <span className="tabular font-mono text-ink-3">{t("train.live.progress", { step: run.steps.length, total })}</span>
            {running && avgMs > 0 && <span className="text-ink-3">· {t("train.live.eta", { t: remaining > 60000 ? `${Math.round(remaining / 60000)} min` : `${Math.round(remaining / 1000)} s` })}</span>}
          </div>
          <div className="mt-1.5">
            <ProgressBar value={run.steps.length / total} />
          </div>
        </div>
        {running ? (
          <Button onClick={() => stopTraining(url)}>
            <Square size={11} aria-hidden /> {t("train.live.stop")}
          </Button>
        ) : (
          <Button variant="primary" onClick={onCompare} disabled={run.status === "error"}>
            <GitCompareArrows size={13} aria-hidden /> {t("train.live.compare")}
          </Button>
        )}
      </div>

      {run.status === "error" && <Notice tone="bad" icon={<XCircle size={14} />}>{t("train.live.error", { msg: run.error })}</Notice>}
      {!running && run.status !== "error" && first && final && (
        <Notice tone="ok" icon={<CheckCircle2 size={14} />}>
          <span className="font-medium">{run.status === "stopped" ? t("train.live.stoppedTitle") : t("train.live.doneTitle")}</span> ·{" "}
          {t("train.live.result", { from: first.perplexity, to: final.perplexity, size: formatBytes(run.adapterBytes, 1), seconds: Math.round((run.finished ?? Date.now() / 1000) - run.started) })}
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-3 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <Section title={t("train.live.loss")}>
          <div className="px-3 pt-3 pb-2">
            <LossChart steps={run.steps} evals={run.evals.filter((e) => !e.final)} totalSteps={total} labels={{ train: t("train.live.lossTrain"), smooth: t("train.live.lossSmooth"), test: t("train.live.lossTest"), step: t("train.live.step") }} />
          </div>
          {last && (
            <div className="grid grid-cols-5 divide-x divide-line border-t border-line text-xs">
              <Stat label={t("train.live.stats.speed")} value={`${Math.round(last.tokensPerSec)}`} unit="tok/s" />
              <Stat label={t("train.live.stats.stepTime")} value={`${Math.round(last.ms)}`} unit="ms" />
              <Stat label={t("train.live.stats.lr")} value={last.lr.toExponential(1)} />
              <Stat label={t("train.live.stats.epoch")} value={last.epoch.toFixed(2)} />
              <Stat label={t("train.live.stats.vram")} value={last.vramPeakBytes ? formatBytes(last.vramPeakBytes, 1) : "—"} />
            </div>
          )}
        </Section>

        <Section title={t("train.live.samples")}>
          <div className="px-3 py-2">
            <p className="text-[11px] text-ink-3">{t("train.live.samplesHint")}</p>
            <div className="selectable mt-2 rounded-md bg-subtle px-2.5 py-1.5 text-xs text-ink-2">{run.samplePrompt}</div>
            <ol className="mt-2 flex flex-col">
              {run.samples.map((s, i) => (
                <li key={i} className="flex gap-2 border-l-2 border-line py-1 pl-2.5 text-[13px]" style={i === run.samples.length - 1 ? { borderColor: "var(--accent)" } : undefined}>
                  <span className="w-9 shrink-0 font-mono text-[11px] text-ink-3">@{s.step}</span>
                  <span className="selectable">{s.text}</span>
                </li>
              ))}
            </ol>
            <div className="mt-2 border-t border-line pt-2 text-xs">
              <span className="text-ink-3">{t("train.live.reference")} </span>
              <span className="selectable">{run.sampleReference}</span>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}

function ConfigRow({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="font-medium">{label}</div>
        <div className="text-xs text-ink-3">{hint}</div>
      </div>
      {children}
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="px-3 py-2">
      <div className="truncate text-[10px] font-semibold tracking-wide text-ink-3 uppercase">{label}</div>
      <div className="tabular font-mono text-[13px] font-semibold">
        {value}
        {unit && <span className="ml-0.5 text-[10px] font-normal text-ink-3">{unit}</span>}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- compare */

function CompareStep({ url, run, dataset, onAgain }: { url: string; run: TrainRun; dataset: DatasetInfo; onAgain: () => void }) {
  const { t } = useTranslation();
  const [prompt, setPrompt] = useState(dataset.examples[0]?.prompt ?? "");
  const [reference, setReference] = useState<string | null>(dataset.examples[0]?.response ?? null);
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [busy, setBusy] = useState<"before" | "after" | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const { learn } = useLearning();
  useEffect(() => () => cancel.current?.(), []);

  const one = (adapter: boolean, set: React.Dispatch<React.SetStateAction<string>>) =>
    new Promise<void>((resolve) => {
      set("");
      cancel.current = generate(url, { prompt, temperature: 0, maxNewTokens: 96, seed: 0, adapter }, (e) => {
        if (e.type === "token" && !e.special) set((s) => s + e.text);
        if (e.type === "done" || e.type === "error") resolve();
      });
    });

  const compare = async () => {
    setBusy("before");
    await one(false, setBefore);
    setBusy("after");
    await one(true, setAfter);
    setBusy(null);
    learn("adapter");
  };

  const first = run.evals[0];
  const final = run.evals.find((e) => e.final);
  const metrics = useMemo(() => (first && final ? [["loss", first.loss, final.loss], ["ppl", first.perplexity, final.perplexity]] : []), [first, final]);

  return (
    <div>
      <StepHeader icon={<GitCompareArrows size={16} />} title={t("train.compare.title")} intro={t("train.compare.intro")} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{t("train.compare.pick")}</span>
        {dataset.examples.map((e, i) => (
          <button
            key={i}
            onClick={() => {
              setPrompt(e.prompt);
              setReference(e.response);
            }}
            className={`max-w-56 truncate rounded-md border px-2 py-0.5 text-xs ${prompt === e.prompt ? "border-accent bg-accent-soft text-accent-soft-ink" : "border-line hover:bg-hover"}`}
          >
            {e.prompt.replace(dataset.instruction, "")}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            setReference(null);
          }}
          placeholder={t("train.compare.custom")}
          className="h-8 min-w-0 flex-1 rounded-md border border-line-strong bg-panel px-2.5 outline-none focus:border-accent"
        />
        <Button variant="primary" size="lg" onClick={compare} disabled={!!busy || !prompt.trim()}>
          {busy ? <Spinner /> : <GitCompareArrows size={13} aria-hidden />} {t("train.compare.run")}
        </Button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Section title={t("train.compare.before")}>
          <p className="selectable min-h-20 px-3 py-3 text-[14px] leading-relaxed whitespace-pre-line">{before || (busy === "before" ? <Spinner /> : <span className="text-ink-3">—</span>)}</p>
        </Section>
        <Section title={t("train.compare.after")} className="ring-1 ring-accent/40">
          <p className="selectable min-h-20 px-3 py-3 text-[14px] leading-relaxed whitespace-pre-line">{after || (busy === "after" ? <Spinner /> : <span className="text-ink-3">—</span>)}</p>
        </Section>
      </div>
      {reference && (
        <div className="mt-2 text-xs">
          <span className="text-ink-3">{t("train.compare.reference")}: </span>
          <span className="selectable">{reference}</span>
        </div>
      )}

      {metrics.length > 0 && (
        <Section title={t("train.compare.metrics")} className="mt-4 max-w-md">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-line text-left text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">
                <th className="px-3 py-1.5">{t("train.compare.metric")}</th>
                <th className="px-3 py-1.5 text-right">{t("train.compare.beforeCol")}</th>
                <th className="px-3 py-1.5 text-right">{t("train.compare.afterCol")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono">
              {metrics.map(([k, b, a]) => (
                <tr key={k as string}>
                  <td className="px-3 py-1.5 font-sans">{t(`train.compare.${k}`)}</td>
                  <td className="tabular px-3 py-1.5 text-right text-ink-2">{(b as number).toFixed(2)}</td>
                  <td className="tabular px-3 py-1.5 text-right font-semibold text-ok">{(a as number).toFixed(2)}</td>
                </tr>
              ))}
              {run.formatEval && (
                <tr>
                  <td className="px-3 py-1.5 font-sans">{t("train.compare.format", { n: run.formatEval.n })}</td>
                  <td className="tabular px-3 py-1.5 text-right text-ink-2">{run.formatEval.before}/{run.formatEval.n}</td>
                  <td className="tabular px-3 py-1.5 text-right font-semibold text-ok">{run.formatEval.after}/{run.formatEval.n}</td>
                </tr>
              )}
            </tbody>
          </table>
        </Section>
      )}

      <div className="mt-4">
        <Button onClick={onAgain}>{t("train.compare.newRun")}</Button>
      </div>
    </div>
  );
}
