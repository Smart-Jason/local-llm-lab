// Models page: a catalog list of the presets with a detail inspector for the selected one.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Play, RefreshCw, TrendingDown } from "lucide-react";
import { assessModels, type Assessment, type ModelId } from "@shared/presets";
import { getBenchmarks, getSystem, listModels, type Benchmarks, type ModelStatus, type SystemInfo } from "@/lib/api";
import { formatBytes, formatGB } from "@/lib/format";
import { DEMO } from "@/lib/hosted";
import { Badge, Button, Spinner, Status } from "@/components/ui";

export default function Home({ backendUrl, loaded, selected, onSelect, onRun, onTrain }: { backendUrl: string; loaded: ModelId | null; selected: ModelId | null; onSelect: (id: ModelId) => void; onRun: (id: ModelId) => void; onTrain: (id: ModelId) => void }) {
  const { t } = useTranslation();
  const [system, setSystem] = useState<SystemInfo | null>(null);
  const [bench, setBench] = useState<Benchmarks>({});
  const [statuses, setStatuses] = useState<ModelStatus[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    getSystem(backendUrl).then(setSystem, (e) => setError(String(e)));
    getBenchmarks(backendUrl).then(setBench, () => setBench({}));
    listModels(backendUrl).then(setStatuses, () => setStatuses([]));
  }, [backendUrl]);
  useEffect(load, [load, loaded]);

  const rows = useMemo(() => (system ? assessModels({ kind: system.kind, memoryGB: system.memoryGB, cpuThreads: system.cpuThreads }) : []), [system]);
  const best = rows.find((r) => r.verdict === "best");
  const current = rows.find((r) => r.model.id === (selected ?? best?.model.id)) ?? null;

  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-5">
        <h1 className="text-[15px] font-semibold">{t("home.catalog")}</h1>
        <span className="rounded bg-subtle px-1.5 font-mono text-[11px] text-ink-3">{rows.length || 3}</span>
        <span className="truncate text-xs text-ink-3">{t("home.subtitle")}</span>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={load}>
          <RefreshCw size={12} aria-hidden /> {t("home.recheck")}
        </Button>
      </header>

      <MachineStrip system={system} error={error} />

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-h-0 overflow-y-auto">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 z-10 bg-content">
              <tr className="border-b border-line text-left text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">
                <th className="py-2 pl-5 font-semibold">{t("nav.models")}</th>
                <th className="px-3 py-2 text-right font-semibold">{t("home.params")}</th>
                <th className="px-3 py-2 text-right font-semibold">{t("home.size")}</th>
                <th className="px-3 py-2 text-right font-semibold">{t("home.speed")}</th>
                <th className="px-3 py-2 font-semibold">{t("home.status")}</th>
                <th className="py-2 pr-5 pl-3 font-semibold">{t("home.fit")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const on = r.model.id === current?.model.id;
                const st = statuses.find((s) => s.id === r.model.id);
                const measured = bench[r.model.id]?.tokensPerSec;
                return (
                  <tr
                    key={r.model.id}
                    onClick={() => onSelect(r.model.id)}
                    onDoubleClick={() => r.verdict !== "too-big" && onRun(r.model.id)}
                    className={`relative border-b border-line ${on ? "bg-selected" : "hover:bg-hover"}`}
                  >
                    <td className="py-2.5 pl-5">
                      {on && <span className="absolute top-0 bottom-0 left-0 w-[3px] bg-accent" aria-hidden />}
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{r.model.displayName}</span>
                        <Badge tone="neutral">{r.model.languages === "en" ? "EN" : "EN · 中文"}</Badge>
                      </div>
                      <div className="font-mono text-[11px] text-ink-3">{r.model.repo}</div>
                    </td>
                    <td className="tabular px-3 text-right font-mono text-xs">{(r.model.params / 1e6).toFixed(0)}M</td>
                    <td className="tabular px-3 text-right font-mono text-xs">{formatBytes(r.model.sizeBytes, 2)}</td>
                    <td className="tabular px-3 text-right font-mono text-xs">
                      {measured ? <span className="text-ok">{Math.round(measured)}</span> : <span className="text-ink-2">~{r.estTokensPerSec}</span>}
                      <span className="text-ink-3"> tok/s</span>
                    </td>
                    <td className="px-3">
                      <ModelState s={st} />
                    </td>
                    <td className="pr-5 pl-3">
                      <Fit a={r} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!system && !error && (
            <div className="flex items-center gap-2 px-5 py-4 text-xs text-ink-3">
              <Spinner /> {t("starting.subtitle")}
            </div>
          )}
          <p className="px-5 py-3 text-xs text-ink-3">{t("home.estimateNote")}</p>
        </div>

        <aside className="min-h-0 overflow-y-auto border-l border-line bg-chrome/40">{current && <Detail a={current} measured={bench[current.model.id]?.tokensPerSec} status={statuses.find((s) => s.id === current.model.id)} onRun={() => onRun(current.model.id)} onTrain={() => onTrain(current.model.id)} />}</aside>
      </div>

    </>
  );
}

function MachineStrip({ system, error }: { system: SystemInfo | null; error: string | null }) {
  const { t } = useTranslation();
  if (error) return <div className="border-b border-line px-5 py-2 text-xs text-bad">{error}</div>;
  if (!system) return <div className="h-[41px] border-b border-line" />;
  const items: [string, string, string][] = [
    ["text-m-gpu", "GPU", system.kind === "cpu" ? t("hardware.noGpu") : `${system.deviceName}${system.kind === "cuda" ? ` · ${formatGB(system.memoryGB)} GB` : ""}`],
    ["text-m-cpu", "CPU", `${system.cpuName ?? ""} · ${t("hardware.threads", { n: system.cpuThreads })}`],
    ["text-m-ram", "RAM", `${formatGB(system.ramGB)} GB`],
    ["text-ink-3", "PyTorch", `${system.torchVersion} · ${system.kind.toUpperCase()}`],
  ];
  return (
    <div className="selectable flex h-[41px] shrink-0 items-center gap-6 overflow-hidden border-b border-line px-5 text-xs whitespace-nowrap">
      <span className="text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{t(DEMO ? "demo.machine" : "home.machineTitle")}</span>
      {items.map(([color, label, value]) => (
        <span key={label} className="flex min-w-0 items-center gap-1.5">
          <span className={`font-mono text-[10.5px] font-semibold ${color}`}>{label}</span>
          <span className="truncate text-ink-2">{value}</span>
        </span>
      ))}
    </div>
  );
}

function ModelState({ s }: { s?: ModelStatus }) {
  const { t } = useTranslation();
  if (!s) return <span className="text-xs text-ink-3">—</span>;
  if (s.loaded) return <Status tone="ok">{t("home.statusLoaded")}</Status>;
  if (s.verified) return <Status tone="accent">{t("home.statusVerified")}</Status>;
  if (s.downloaded) return <Status tone="neutral">{t("home.statusDownloaded")}</Status>;
  return <span className="text-xs text-ink-3">{t("home.statusNone")}</span>;
}

function Fit({ a }: { a: Assessment }) {
  const { t } = useTranslation();
  if (a.verdict === "best") return <Badge tone="accent">{t("home.best")}</Badge>;
  if (a.verdict === "slow") return <Badge tone="warn">{t("home.slow")}</Badge>;
  if (a.verdict === "too-big") return <Badge tone="bad">{t("home.tooBig")}</Badge>;
  return <Badge tone="neutral">{t("home.ok")}</Badge>;
}

function Detail({ a, measured, status, onRun, onTrain }: { a: Assessment; measured?: number; status?: ModelStatus; onRun: () => void; onTrain: () => void }) {
  const { t } = useTranslation();
  const blocked = a.verdict === "too-big";
  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold tracking-tight">{a.model.displayName}</h2>
          <Fit a={a} />
        </div>
        <div className="selectable font-mono text-[11px] text-ink-3">{a.model.repo}</div>
      </div>

      <p className="text-[13px] leading-relaxed text-ink-2">{t(a.reasonKey, { min: a.estTrainMinutes, need: formatGB(a.trainGB), have: formatGB(a.usableGB) })}</p>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
        <Metric label={t("home.speed")} value={measured ? Math.round(measured) : a.estTokensPerSec} unit="tok/s" tag={measured ? t("home.measured") : t("home.estimated")} accent={!!measured} />
        <Metric label={t("home.trainTime")} value={a.estTrainMinutes} unit="min" tag={t("home.estimated")} />
        <Metric label={t("home.memRun")} value={formatGB(a.runGB)} unit="GB" />
        <Metric label={t("home.memTrain")} value={formatGB(a.trainGB)} unit="GB" />
      </div>

      <dl className="flex flex-col gap-1.5 text-xs">
        <Kv k={t("home.language")} v={a.model.languages === "en" ? t("home.langEn") : t("home.langMulti")} />
        <Kv k={t("home.params")} v={`${(a.model.params / 1e6).toFixed(0)} M`} />
        <Kv k={t("home.size")} v={formatBytes(a.model.sizeBytes, 2)} />
        <Kv k={t("home.license")} v={a.model.license} />
        <Kv k={t("home.source")} v={`huggingface.co @ ${a.model.revision.slice(0, 7)}`} />
        {status && <Kv k={t("home.status")} v={<ModelState s={status} />} />}
      </dl>

      <div className="flex gap-2">
        <Button variant="primary" size="lg" className="flex-1" disabled={blocked} onClick={onRun}>
          <Play size={13} aria-hidden /> {t("home.run")}
        </Button>
        <Button size="lg" className="flex-1" disabled={blocked} onClick={onTrain}>
          <TrendingDown size={13} aria-hidden /> {t("home.train")}
        </Button>
      </div>
    </div>
  );
}

function Metric({ label, value, unit, tag, accent = false }: { label: string; value: number | string; unit: string; tag?: string; accent?: boolean }) {
  return (
    <div className="bg-panel px-3 py-2.5">
      <div className="flex items-center gap-1 text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">
        {label}
        {tag && <span className={`ml-auto font-normal normal-case ${accent ? "text-ok" : ""}`}>{tag}</span>}
      </div>
      <div className="tabular mt-0.5 font-mono text-xl font-semibold">
        {value}
        <span className="ml-1 text-xs font-normal text-ink-3">{unit}</span>
      </div>
    </div>
  );
}

function Kv({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-24 shrink-0 text-ink-3">{k}</dt>
      <dd className="selectable min-w-0 flex-1 truncate font-mono text-[11px] text-ink-2">{v}</dd>
    </div>
  );
}
