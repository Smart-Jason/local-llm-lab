// Guide: a manual for the app itself (pages, controls, workflows). The text lives in web/src/guide/<language>.md.
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import en from "@/guide/en.md?raw";
import zhCN from "@/guide/zh-CN.md?raw";
import zhTW from "@/guide/zh-TW.md?raw";
import { Doc, parseDoc } from "@/components/Doc";

const SOURCES: Record<string, string> = { en, "zh-CN": zhCN, "zh-TW": zhTW };

export default function Guide() {
  const { t, i18n } = useTranslation();
  const blocks = useMemo(() => parseDoc(SOURCES[i18n.language] ?? en), [i18n.language]);
  const sections = useMemo(() => blocks.flatMap((b) => (b.kind === "h2" ? [b] : [])), [blocks]);
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(sections[0]?.id);

  // Highlight the section whose heading was scrolled past most recently.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => {
      const top = el.getBoundingClientRect().top + 24;
      let current = sections[0]?.id;
      for (const s of sections) {
        const h = document.getElementById(s.id);
        if (h && h.getBoundingClientRect().top <= top) current = s.id;
      }
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) current = sections[sections.length - 1]?.id;
      setActive(current);
    };
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [sections]);

  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line px-5">
        <h1 className="text-[15px] font-semibold">{t("guide.title")}</h1>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav className="hidden w-56 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-line p-3 lg:flex" aria-label={t("guide.contents")}>
          <div className="mb-1 px-2 text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{t("guide.contents")}</div>
          {sections.map((s) => (
            <button
              key={s.id}
              aria-current={active === s.id}
              onClick={() => document.getElementById(s.id)?.scrollIntoView({ block: "start" })}
              className={`rounded-md px-2 py-1.5 text-left text-[13px] ${active === s.id ? "bg-selected font-medium text-ink" : "text-ink-2 hover:bg-hover hover:text-ink"}`}
            >
              {s.text}
            </button>
          ))}
        </nav>
        <div ref={scroller} className="min-w-0 flex-1 overflow-y-auto">
          <article className="mx-auto max-w-3xl px-6 py-6">
            <Doc blocks={blocks} />
          </article>
        </div>
      </div>
    </>
  );
}
