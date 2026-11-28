// A small console for typing one command at a time, used wherever the lab lets you do a step by hand.
// Commands run on this computer through the Electron bridge, which refuses anything outside the lesson.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Check, Copy, FolderOpen, Loader2, Play, ShieldAlert, Square } from "lucide-react";
import type { RunEvent, RunScope } from "@shared/types";
import { MODELS } from "@shared/presets";
import { bridge } from "@/lib/bridge";
import { announceRelease } from "@/lib/engineRelease";
import { formatBytes } from "@/lib/format";
import { Button, Notice } from "./ui";
import { Highlighted } from "./Code";

type Line = { kind: "cmd" | "out" | "info" | "bad"; text: string; progress?: boolean };

/** Only one command runs at a time; output belongs to the console that started it. */
let owner: string | null = null;

export function Console({
  scope,
  prompt,
  cwd,
  hint,
  height = "h-44",
  onStart,
  onExit,
}: {
  scope: "setup" | "lab";
  prompt: string;
  /** Shown above the output, with a button that opens it. */
  cwd?: string;
  hint: ReactNode;
  height?: string;
  onStart?: () => void;
  onExit?: (code: number | null, seconds: number, output: string[]) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [blocked, setBlocked] = useState<{ key: string; detail: string } | null>(null);
  const outRef = useRef<HTMLDivElement>(null);
  const output = useRef<string[]>([]);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;

  useEffect(
    () =>
      bridge.onRunEvent((e: RunEvent) => {
        if (owner !== id) return;
        if (e.type === "output") {
          output.current.push(e.line);
          setLines((l) => {
            const last = l[l.length - 1];
            if (e.replace && last?.progress) return [...l.slice(0, -1), { kind: "out", text: e.line, progress: true }];
            return [...l, { kind: "out" as const, text: e.line, progress: e.replace }].slice(-400);
          });
        } else if (e.type === "memory") {
          // The app's own note, before the script's output: what happened to the engine's copy.
          const name = MODELS.find((m) => m.id === e.model)?.displayName ?? e.model;
          const vars = { model: name, need: formatBytes(e.needBytes), free: formatBytes(e.freeBytes), freed: formatBytes(e.freedBytes ?? 0), where: t(e.device === "cuda" ? "handsOn.memory.vram" : "handsOn.memory.ram") };
          setLines((l) => [...l, { kind: "info" as const, text: t(`handsOn.memory.${e.action}`, vars) }]);
          if (e.action === "freed") announceRelease(e.model);
        } else {
          owner = null;
          setRunning(false);
          setLines((l) => [...l, e.code === 0 ? { kind: "info" as const, text: t("install.manual.exitOk", { s: e.seconds }) } : { kind: "bad" as const, text: t("install.manual.exitFail", { code: e.code ?? "?" }) }]);
          exitRef.current?.(e.code, e.seconds, output.current);
        }
      }),
    [id, t],
  );

  // A console that goes away mid-command stops it, so nothing keeps running unseen.
  useEffect(
    () => () => {
      if (owner === id) {
        owner = null;
        void bridge.stopCommand();
      }
    },
    [id],
  );

  useEffect(() => {
    outRef.current?.scrollTo({ top: outRef.current.scrollHeight });
  }, [lines]);

  const run = async () => {
    const text = input.trim();
    if (!text || running) return;
    setBlocked(null);
    setLines((l) => [...l, { kind: "cmd", text }]);
    owner = id;
    const r = await bridge.runCommand(text, scope as RunScope);
    if (!r.ok) {
      owner = null;
      setBlocked({ key: r.reasonKey, detail: r.detail ?? "" });
      setLines((l) => [...l, { kind: "bad", text: t("install.manual.blocked") }]);
      return;
    }
    output.current = [];
    setInput("");
    setRunning(true);
    onStart?.();
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") void run();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-line bg-chrome">
        {cwd && (
          <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-[11px] text-ink-3">
            <span className="min-w-0 truncate">
              <Trans i18nKey="install.manual.runsIn" values={{ path: cwd }} components={[<code className="font-mono text-ink-2" />]} />
            </span>
            <button className="ml-auto inline-flex shrink-0 items-center gap-1 rounded px-1 hover:bg-hover hover:text-ink" onClick={() => bridge.openPath(cwd)}>
              <FolderOpen size={12} aria-hidden /> {t("common.openFolder")}
            </button>
          </div>
        )}
        <div ref={outRef} className={`${height} overflow-auto px-3 py-2 font-mono text-[11.5px] leading-relaxed`} aria-live="polite">
          {lines.length === 0 ? (
            <div className="text-ink-3">{hint}</div>
          ) : (
            lines.map((l, i) => (
              <div key={i} className={l.kind === "cmd" ? "text-ink" : l.kind === "bad" ? "text-bad" : l.kind === "info" ? "text-accent" : "text-ink-2"}>
                {l.kind === "cmd" ? <span className="text-ink-3">{prompt} </span> : null}
                <span className="break-all whitespace-pre-wrap">{l.text}</span>
              </div>
            ))
          )}
          {running && <Loader2 size={12} className="mt-1 animate-spin text-ink-3" aria-hidden />}
        </div>
        <div className="flex items-center gap-2 border-t border-line px-3 py-1.5">
          <span className="shrink-0 font-mono text-[12px] text-ink-3">{prompt}</span>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            disabled={running}
            spellCheck={false}
            autoComplete="off"
            placeholder={t("install.manual.placeholder")}
            aria-label={t("install.manual.placeholder")}
            className="h-7 min-w-0 flex-1 bg-transparent font-mono text-[12.5px] outline-none placeholder:text-ink-3"
          />
          {running ? (
            <Button size="sm" variant="ghost" onClick={() => bridge.stopCommand()}>
              <Square size={11} aria-hidden /> {t("install.manual.stop")}
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={run} disabled={!input.trim()}>
              <Play size={11} aria-hidden /> {t("install.manual.run")}
            </Button>
          )}
        </div>
      </div>
      {blocked && (
        <Notice tone="warn" icon={<ShieldAlert size={14} />}>
          <div className="font-medium">{t("install.manual.blocked")}</div>
          <div>{t(`install.guard.${blocked.key}`, { detail: blocked.detail })}</div>
        </Notice>
      )}
    </div>
  );
}

/** A command to type, with a copy button and a line explaining its parts. */
export function CommandBox({ label, command, explain }: { label?: string; command: string; explain?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div>
      <div className="mb-1 flex items-center gap-2 text-[11px] text-ink-3">
        <span className="font-semibold tracking-wide uppercase">{label ?? t("install.manual.command")}</span>
        <CopyButton text={command} />
      </div>
      <pre className="selectable rounded-md border border-line bg-content px-3 py-2 font-mono text-[12.5px] break-all whitespace-pre-wrap"><Highlighted code={command} lang="shell" /></pre>
      {explain && <p className="mt-1.5 text-xs leading-relaxed text-ink-3">{explain}</p>}
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable: the text is still selectable */
    }
  };
  return (
    <button onClick={copy} className="ml-auto inline-flex h-5 items-center gap-1 rounded px-1.5 text-[11px] text-ink-2 hover:bg-hover hover:text-ink">
      {copied ? <Check size={11} className="text-ok" aria-hidden /> : <Copy size={11} aria-hidden />}
      {copied ? t("guide.copied") : t("guide.copy")}
    </button>
  );
}

/** The shell prompt the console shows: PowerShell style on Windows, sh style elsewhere. */
export function shellPrompt(folder: string) {
  return bridge.platform === "win32" || bridge.platform === "web" ? `PS ${folder}>` : `${folder} $`;
}
