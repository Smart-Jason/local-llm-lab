// Training loss over steps: the raw per-step loss (faint), a smoothed line, and held-out evaluations (dots).
import { useEffect, useRef, useState } from "react";
import type { TrainStep } from "@/lib/api";

export function LossChart({ steps, evals, totalSteps, height = 200, labels }: { steps: TrainStep[]; evals: { step: number; loss: number }[]; totalSteps: number; height?: number; labels: { train: string; smooth: string; test: string; step: string } }) {
  // Draw at the container's real width so text stays crisp and the plot fills the panel.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(600);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const H = height;
  const pad = { l: 34, r: 12, t: 10, b: 22 };
  const all = [...steps.map((s) => s.loss), ...evals.map((e) => e.loss), 0.5];
  const yMax = Math.ceil(Math.max(...all, 1) * 2) / 2;
  const x = (s: number) => pad.l + (s / Math.max(1, totalSteps)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / yMax) * (H - pad.t - pad.b);

  // Exponential moving average: what the loss is "really" doing under the step-to-step noise.
  let ema: number | null = null;
  const smooth = steps.map((s) => {
    ema = ema == null ? s.loss : ema * 0.85 + s.loss * 0.15;
    return [s.step, ema] as const;
  });
  const path = (pts: readonly (readonly [number, number])[]) => pts.map(([s, v], i) => `${i ? "L" : "M"}${x(s).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const yTicks = Array.from({ length: 5 }, (_, i) => (yMax * i) / 4);
  const xTicks = Array.from({ length: 5 }, (_, i) => Math.round((totalSteps * i) / 4));

  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" style={{ height }} role="img" aria-label="Training loss">
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={pad.l - 6} y={y(v) + 3} textAnchor="end" className="fill-ink-3 font-mono" fontSize="9">
              {v.toFixed(1)}
            </text>
          </g>
        ))}
        {xTicks.map((s) => (
          <text key={s} x={x(s)} y={H - 6} textAnchor="middle" className="fill-ink-3 font-mono" fontSize="9">
            {s}
          </text>
        ))}
        {steps.length > 1 && <path d={path(steps.map((s) => [s.step, s.loss] as const))} fill="none" stroke="var(--m-cpu)" strokeOpacity="0.3" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
        {smooth.length > 1 && <path d={path(smooth)} fill="none" stroke="var(--m-cpu)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
        {evals.length > 1 && <path d={path(evals.map((e) => [e.step, e.loss] as const))} fill="none" stroke="var(--m-vram)" strokeWidth="1.25" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
        {evals.map((e, i) => (
          <circle key={i} cx={x(e.step)} cy={y(e.loss)} r="3.5" fill="var(--panel)" stroke="var(--m-vram)" strokeWidth="1.75" />
        ))}
      </svg>
      <div className="mt-1 flex gap-4 px-1 text-[11px] text-ink-3">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 bg-m-cpu opacity-40" aria-hidden />
          {labels.train}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 bg-m-cpu" aria-hidden />
          {labels.smooth}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full border-[1.5px] border-m-vram" aria-hidden />
          {labels.test}
        </span>
        <span className="ml-auto font-mono">{labels.step} →</span>
      </div>
    </div>
  );
}
