import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { logoSvg } from "@shared/logo";
import { useTheme } from "@/lib/theme";

type Variant = "primary" | "secondary" | "ghost";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-ink border-transparent shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] hover:brightness-110 active:brightness-95",
  secondary: "bg-panel text-ink border-line-strong shadow-[0_1px_0_rgb(0_0_0/0.04)] hover:bg-subtle active:bg-selected",
  ghost: "bg-transparent text-ink-2 border-transparent hover:bg-hover hover:text-ink active:bg-selected",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  const sz = size === "sm" ? "h-6 px-2 text-xs gap-1" : size === "lg" ? "h-9 px-4 text-[13px] gap-2" : "h-7 px-3 text-[13px] gap-1.5";
  return (
    <button
      className={`inline-flex shrink-0 items-center justify-center rounded-md border font-medium whitespace-nowrap transition-[background,filter,color] duration-100 disabled:pointer-events-none disabled:opacity-40 ${sz} ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Square icon-only button with a tooltip. */
export function IconButton({ label, active = false, tipPos, className = "", children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean; tipPos?: "right" | "bottom" }) {
  return (
    <button
      aria-label={label}
      data-tip={label}
      data-tip-pos={tipPos === "bottom" ? "bottom" : undefined}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${active ? "bg-selected text-ink" : "text-ink-3 hover:bg-hover hover:text-ink"} disabled:opacity-35 disabled:hover:bg-transparent ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/** A bordered group, like a settings pane section. */
export function Section({ title, actions, className = "", children }: { title?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`overflow-hidden rounded-lg border border-line bg-panel ${className}`}>
      {(title || actions) && (
        <header className="flex h-9 items-center gap-2 border-b border-line px-3">
          <h2 className="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{title}</h2>
          <div className="ml-auto flex items-center gap-1.5">{actions}</div>
        </header>
      )}
      {children}
    </section>
  );
}

/** Label/value rows, like a native property inspector. */
export function PropertyList({ rows }: { rows: { label: ReactNode; value: ReactNode; icon?: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map((r, i) => (
        <div key={i} className="flex min-h-8 items-center gap-2 px-3 py-1.5">
          {r.icon && (
            <span className="text-ink-3" aria-hidden>
              {r.icon}
            </span>
          )}
          <dt className="w-32 shrink-0 text-ink-2">{r.label}</dt>
          <dd className="selectable tabular min-w-0 flex-1 truncate font-mono text-xs">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

type Tone = "neutral" | "accent" | "ok" | "warn" | "bad";
const tones: Record<Tone, string> = {
  neutral: "bg-subtle text-ink-2",
  accent: "bg-accent-soft text-accent-soft-ink",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex h-[18px] shrink-0 items-center gap-1 rounded px-1.5 text-[10.5px] font-semibold tracking-wide ${tones[tone]}`}>{children}</span>;
}

/** Small status dot + label, like "● Loaded". */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  const dot = { neutral: "bg-ink-3", accent: "bg-accent", ok: "bg-ok", warn: "bg-warn", bad: "bg-bad" }[tone];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-2">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />
      {children}
    </span>
  );
}

export function Notice({ tone, icon, children }: { tone: Exclude<Tone, "neutral" | "accent">; icon?: ReactNode; children: ReactNode }) {
  return (
    <div className={`flex gap-2 rounded-md px-2.5 py-2 text-[13px] ${tones[tone]}`}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div>{children}</div>
    </div>
  );
}

export function ProgressBar({ value, indeterminate = false, color = "bg-accent" }: { value: number; indeterminate?: boolean; color?: string }) {
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-selected">
      <div
        className={`h-full rounded-full ${color} transition-[width] duration-700 ease-out ${indeterminate ? "w-1/3 animate-pulse" : ""}`}
        style={indeterminate ? undefined : { width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }}
      />
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} size={14} aria-hidden />;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-current/25 px-1 font-mono text-[10px] leading-4 opacity-75">{children}</kbd>;
}

/** Themed range slider with the filled part in the accent color. */
export function Slider({ value, min, max, step, onChange, className = "", label }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; className?: string; label?: string }) {
  const fill = `${((value - min) / (max - min)) * 100}%`;
  return (
    <input
      type="range"
      aria-label={label}
      className={`slider ${className}`}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ ["--fill" as string]: fill }}
    />
  );
}

/** Segmented control: a row of mutually exclusive options. */
export function Segmented<T extends string | number>({ value, options, onChange, size = "md" }: { value: T; options: { value: T; label: ReactNode; icon?: ReactNode }[]; onChange: (v: T) => void; size?: "sm" | "md" }) {
  return (
    <div role="radiogroup" className="inline-flex rounded-md border border-line-strong bg-subtle p-0.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex items-center gap-1.5 rounded-[5px] font-medium transition-colors ${size === "sm" ? "h-5 px-2 text-[11px]" : "h-6 px-2.5 text-xs"} ${on ? "bg-panel text-ink shadow-[0_1px_2px_rgb(0_0_0/0.15)]" : "text-ink-3 hover:text-ink"}`}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Dropdown menu button (custom-drawn, not the browser's <select>). */
export function Select<T extends string | number>({ value, options, onChange, className = "", label }: { value: T; options: { value: T; label: ReactNode; hint?: ReactNode }[]; onChange: (v: T) => void; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = options.find((o) => o.value === value);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-7 w-full items-center gap-2 rounded-md border border-line-strong bg-panel px-2.5 text-left text-[13px] hover:bg-subtle"
      >
        <span className="min-w-0 flex-1 truncate">{current?.label}</span>
        <ChevronDown size={13} className="text-ink-3" aria-hidden />
      </button>
      {open && (
        <ul role="listbox" className="absolute top-[calc(100%+4px)] right-0 left-0 z-40 min-w-max overflow-hidden rounded-lg bg-panel p-1" style={{ boxShadow: "var(--shadow)" }}>
          {options.map((o) => (
            <li key={String(o.value)}>
              <button
                role="option"
                aria-selected={o.value === value}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-hover"
              >
                <span className="w-3.5">{o.value === value && <Check size={13} className="text-accent" aria-hidden />}</span>
                <span className="flex-1">{o.label}</span>
                {o.hint && <span className="text-xs text-ink-3">{o.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The app mark, in the palette that matches the current theme. Small sizes use the simplified version. */
export function Logo({ size = 20 }: { size?: number }) {
  const { resolved } = useTheme();
  const svg = useMemo(() => logoSvg({ theme: resolved, compact: size < 28, size }), [resolved, size]);
  // The markup comes from our own generator in shared/logo.ts, never from user input.
  return <span aria-hidden className="inline-flex shrink-0" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
