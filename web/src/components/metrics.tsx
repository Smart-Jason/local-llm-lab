// The live dashboard strip: metric tiles with one-minute sparklines. Each metric keeps its own color.
import { useTranslation } from "react-i18next";
import type { Telemetry } from "@/lib/api";
import { formatGB } from "@/lib/format";

export type MetricColor = "cpu" | "ram" | "gpu" | "vram" | "speed";

export function Sparkline({ values, max, color, className = "" }: { values: number[]; max: number; color: MetricColor; className?: string }) {
  const w = 120;
  const h = 28;
  const stroke = `var(--m-${color})`;
  if (values.length < 2) return <svg viewBox={`0 0 ${w} ${h}`} className={className} aria-hidden />;
  const step = w / (values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 1 - (Math.min(v, max) / max) * (h - 3)).toFixed(1)}`);
  const id = `spark-${color}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="1" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${pts.join(" ")} ${w},${h}`} fill={`url(#${id})`} />
      <polyline points={pts.join(" ")} fill="none" stroke={stroke} strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function Tile({ label, value, unit, values, max, color }: { label: string; value: string; unit?: string; values: number[]; max: number; color: MetricColor }) {
  return (
    <div className="relative min-w-0 overflow-hidden rounded-md border border-line bg-panel">
      <div className="flex items-baseline gap-1.5 px-2.5 pt-1.5">
        <span className="h-1.5 w-1.5 self-center rounded-full" style={{ background: `var(--m-${color})` }} aria-hidden />
        <span className="text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{label}</span>
        <span className="tabular ml-auto font-mono text-[13px] font-semibold">
          {value}
          {unit && <span className="ml-0.5 text-[10px] font-normal text-ink-3">{unit}</span>}
        </span>
      </div>
      <Sparkline values={values} max={max} color={color} className="mt-0.5 block h-7 w-full" />
    </div>
  );
}

/** CPU, RAM, GPU and VRAM over the last minute, plus one context-specific tile (e.g. tokens/s or loss). */
export function MetricsStrip({ history, extra }: { history: Telemetry[]; extra?: { label: string; value: string; unit?: string; values: number[]; max: number } }) {
  const { t } = useTranslation();
  const last = history[history.length - 1];
  const gpu = last?.gpu;
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(118px,1fr))] gap-2">
      <Tile color="cpu" label={t("run.metrics.cpu")} value={last ? `${Math.round(last.cpu_percent)}` : "—"} unit="%" values={history.map((s) => s.cpu_percent)} max={100} />
      <Tile color="ram" label={t("run.metrics.ram")} value={last ? formatGB(last.ram_used_gb) : "—"} unit="GB" values={history.map((s) => s.ram_used_gb)} max={last?.ram_total_gb ?? 16} />
      <Tile color="gpu" label={t("run.metrics.gpu")} value={gpu ? `${Math.round(gpu.util_percent)}` : "—"} unit={gpu ? "%" : undefined} values={history.map((s) => s.gpu?.util_percent ?? 0)} max={100} />
      <Tile color="vram" label={t("run.metrics.vram")} value={gpu ? formatGB(gpu.vram_used_gb) : "—"} unit={gpu ? "GB" : undefined} values={history.map((s) => s.gpu?.vram_used_gb ?? 0)} max={gpu?.vram_total_gb ?? 1} />
      <Tile color="speed" label={extra?.label ?? t("run.metrics.speed")} value={extra?.value ?? "—"} unit={extra?.unit} values={extra?.values ?? []} max={extra?.max ?? 1} />
    </div>
  );
}
