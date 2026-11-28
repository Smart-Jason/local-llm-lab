// Renders the small Markdown subset used by the in-app guide: ## / ### headings, paragraphs,
// - and 1. lists, | tables |, > notes, ``` code blocks (with a copy button), and the inline forms documented on Inline.
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Award,
  BookOpen,
  Bot,
  Boxes,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  FlaskConical,
  FolderOpen,
  Gauge,
  GitCompareArrows,
  Info,
  Languages,
  Lightbulb,
  MessageCircleQuestion,
  MessageSquareText,
  Moon,
  Play,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Square,
  Sun,
  TrendingDown,
  Code2,
  Hand,
  Network,
  Terminal,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "./ui";

export type Block =
  | { kind: "h2"; text: string; id: string }
  | { kind: "h3"; text: string }
  | { kind: "p"; text: string }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "note"; text: string }
  | { kind: "code"; lang: string; code: string };

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

export function parseDoc(src: string): Block[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  let h2 = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
    } else if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const body: string[] = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) body.push(lines[i]);
      i++;
      out.push({ kind: "code", lang, code: body.join("\n") });
    } else if (line.startsWith("## ")) {
      out.push({ kind: "h2", text: line.slice(3).trim(), id: `section-${h2++}` });
      i++;
    } else if (line.startsWith("### ")) {
      out.push({ kind: "h3", text: line.slice(4).trim() });
      i++;
    } else if (line.startsWith("|")) {
      const rows: string[][] = [];
      for (; i < lines.length && lines[i].startsWith("|"); i++) rows.push(cells(lines[i]));
      const [head, , ...body] = rows;
      out.push({ kind: "table", head, rows: body });
    } else if (line.startsWith("> ")) {
      out.push({ kind: "note", text: line.slice(2) });
      i++;
    } else if (/^(-|\d+\.) /.test(line)) {
      const ordered = /^\d+\. /.test(line);
      const items: string[] = [];
      for (; i < lines.length && /^(-|\d+\.) /.test(lines[i]); i++) items.push(lines[i].replace(/^(-|\d+\.) /, ""));
      out.push({ kind: ordered ? "ol" : "ul", items });
    } else {
      const para: string[] = [];
      for (; i < lines.length && lines[i].trim() && !/^(#{2,3} |```|\||> |- |\d+\. )/.test(lines[i]); i++) para.push(lines[i]);
      out.push({ kind: "p", text: para.join(" ") });
    }
  }
  return out;
}

/** A small ring like the one in the rail, for :progress:. */
function RingIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <circle cx="7" cy="7" r="5.5" fill="none" stroke="var(--line-strong)" strokeWidth="2" />
      <path d="M7 1.5 A5.5 5.5 0 0 1 12.5 7" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** :name: in the guide text renders the same icon the app uses for that control. */
const ICONS: Record<string, LucideIcon> = {
  models: Boxes,
  run: MessageSquareText,
  train: FlaskConical,
  assistant: Bot,
  datasets: Database,
  guide: BookOpen,
  sun: Sun,
  moon: Moon,
  language: Languages,
  settings: Settings,
  folder: FolderOpen,
  download: Download,
  verify: ShieldCheck,
  gauge: Gauge,
  play: Play,
  stop: Square,
  compare: GitCompareArrows,
  trend: TrendingDown,
  check: Check,
  explain: Lightbulb,
  tutor: MessageCircleQuestion,
  log: ScrollText,
  guarded: ShieldCheck,
  unguarded: ShieldAlert,
  award: Award,
  link: ExternalLink,
  recheck: RefreshCw,
  architecture: Network,
  hand: Hand,
  code: Code2,
  terminal: Terminal,
  auto: Wand2,
};

function Icon({ name }: { name: string }) {
  if (name === "progress") return <span className="inline-flex translate-y-[2px]"><RingIcon /></span>;
  const C = ICONS[name];
  return C ? <C size={14} className="inline-block -translate-y-px text-ink" aria-hidden /> : <>{`:${name}:`}</>;
}

const TONES = new Set(["neutral", "accent", "ok", "warn", "bad"]);

/**
 * Inline markup: **bold**, *italic*, `code`, [text](https://…), plus three guide-only forms that mirror the UI:
 * :icon: (an app icon), [[Label]] / [[!Label]] (a button / primary button, may contain an icon) and {{tone:Label}} (a badge).
 */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\[\[[^\]]+\]\]|\{\{[a-z]+:[^}]+\}\}|:[a-z]+:|\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((p, i): ReactNode => {
        const btn = /^\[\[(!?)(.+)\]\]$/.exec(p);
        if (btn)
          return (
            <span
              key={i}
              className={`mx-px inline-flex h-[22px] translate-y-[-1px] items-center gap-1 rounded-md px-1.5 align-middle text-[12px] font-medium whitespace-nowrap ${btn[1] ? "bg-accent text-accent-ink" : "border border-line-strong bg-panel text-ink"}`}
            >
              <Inline text={btn[2].trim()} />
            </span>
          );
        const badge = /^\{\{([a-z]+):(.+)\}\}$/.exec(p);
        if (badge && TONES.has(badge[1])) return <Badge key={i} tone={badge[1] as "neutral"}>{badge[2]}</Badge>;
        const icon = /^:([a-z]+):$/.exec(p);
        if (icon) return <Icon key={i} name={icon[1]} />;
        if (p.startsWith("**") && p.endsWith("**")) return <strong key={i} className="font-semibold text-ink">{p.slice(2, -2)}</strong>;
        if (p.startsWith("`") && p.endsWith("`")) return <code key={i} className="rounded bg-subtle px-1 py-px font-mono text-[0.88em]">{p.slice(1, -1)}</code>;
        const link = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(p);
        if (link)
          return (
            <a key={i} href={link[2]} target="_blank" rel="noreferrer" className="text-accent hover:underline">
              {link[1]}
            </a>
          );
        if (p.length > 2 && p.startsWith("*") && p.endsWith("*")) return <em key={i}>{p.slice(1, -1)}</em>;
        return p;
      })}
    </>
  );
}

function CodeBlock({ code }: { code: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable: the text is still selectable */
    }
  };
  return (
    <div className="group relative rounded-lg border border-line bg-chrome">
      <pre className="selectable overflow-x-auto px-3.5 py-3 font-mono text-[12.5px] leading-relaxed">
        {code.split("\n").map((l, i) => (
          <div key={i} className={l.startsWith("#") ? "text-ink-3" : ""}>
            {l || " "}
          </div>
        ))}
      </pre>
      <button
        onClick={copy}
        aria-label={t("guide.copy")}
        className="absolute top-2 right-2 flex h-6 items-center gap-1 rounded-md border border-line bg-panel px-1.5 text-[11px] text-ink-2 opacity-0 transition-opacity group-hover:opacity-100 hover:text-ink focus:opacity-100"
      >
        {copied ? <Check size={12} className="text-ok" aria-hidden /> : <Copy size={12} aria-hidden />}
        {copied ? t("guide.copied") : t("guide.copy")}
      </button>
    </div>
  );
}

export function Doc({ blocks }: { blocks: Block[] }) {
  return (
    <div className="flex flex-col gap-3 text-[13.5px] leading-relaxed text-ink-2">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "h2":
            return (
              <h2 key={i} id={b.id} className="mt-6 scroll-mt-4 border-b border-line pb-2 text-[17px] font-semibold text-ink first:mt-0">
                {b.text}
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="mt-2 text-[14px] font-semibold text-ink">
                {b.text}
              </h3>
            );
          case "p":
            return (
              <p key={i} className="selectable">
                <Inline text={b.text} />
              </p>
            );
          case "ul":
          case "ol": {
            const List = b.kind === "ul" ? "ul" : "ol";
            return (
              <List key={i} className={`selectable flex flex-col gap-1 pl-5 ${b.kind === "ul" ? "list-disc" : "list-decimal"} marker:text-ink-3`}>
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Inline text={it} />
                  </li>
                ))}
              </List>
            );
          }
          case "table":
            return (
              <div key={i} className="overflow-x-auto rounded-lg border border-line">
                <table className="selectable w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-line bg-panel text-left">
                      {b.head.map((h, j) => (
                        <th key={j} className="px-3 py-1.5 text-[11.5px] font-semibold text-ink-3">
                          <Inline text={h} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {b.rows.map((r, j) => (
                      <tr key={j} className="align-top">
                        {r.map((c, k) => (
                          <td key={k} className={`px-3 py-1.5 ${k === 0 ? "whitespace-nowrap text-ink" : ""}`}>
                            <Inline text={c} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "note":
            return (
              <div key={i} className="flex gap-2 rounded-md border border-line bg-panel px-3 py-2 text-[13px]">
                <Info size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                <span className="selectable">
                  <Inline text={b.text} />
                </span>
              </div>
            );
          case "code":
            return <CodeBlock key={i} code={b.code} />;
        }
      })}
    </div>
  );
}
