import { useMemo } from "react";
import { highlightPython, highlightShell } from "@/lib/highlight";

/** Code with syntax colors (see the .tk-* rules in index.css). */
export function Highlighted({ code, lang }: { code: string; lang: "python" | "shell" }) {
  const tokens = useMemo(() => (lang === "python" ? highlightPython(code) : highlightShell(code)), [code, lang]);
  return (
    <>
      {tokens.map((t, i) =>
        t.kind === "plain" ? (
          <span key={i}>{t.text}</span>
        ) : (
          <span key={i} className={`tk-${t.kind}`}>
            {t.text}
          </span>
        ),
      )}
    </>
  );
}
