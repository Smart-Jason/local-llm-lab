"""Knowledge cards from skills/local-llm-lab/knowledge/*.md, searched by keyword overlap."""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parents[3] / "skills" / "local-llm-lab"


@lru_cache(maxsize=1)
def cards() -> list[dict]:
    out = []
    for path in sorted((SKILL_DIR / "knowledge").glob("*.md")):
        text = path.read_text(encoding="utf-8")
        meta, body = {}, text
        m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
        if m:
            body = m.group(2)
            for line in m.group(1).splitlines():
                if ":" in line:
                    k, v = line.split(":", 1)
                    meta[k.strip()] = v.strip()
        out.append({"id": path.stem, "title": meta.get("title", path.stem), "keywords": meta.get("keywords", ""), "body": body.strip()})
    return out


def skill_rules() -> str:
    """The SKILL.md body (without front matter): the behavior rules both agents follow."""
    try:
        text = (SKILL_DIR / "SKILL.md").read_text(encoding="utf-8")
    except OSError:
        return ""
    return re.sub(r"^---\n.*?\n---\n", "", text, flags=re.S)


def _words(s: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9]+", s.lower()) if len(w) > 1}


def search(query: str, k: int = 2) -> list[dict]:
    q = _words(query)
    scored = []
    for c in cards():
        kw = _words(c["keywords"]) | _words(c["title"])
        score = 3 * len(q & kw) + len(q & _words(c["body"]))
        if score:
            scored.append((score, c))
    scored.sort(key=lambda x: -x[0])
    return [c for _, c in scored[:k]]
