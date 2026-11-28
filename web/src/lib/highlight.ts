// A small syntax highlighter for the two kinds of code the lab shows: the condensed Python behind
// each step (CodePanel) and one-line shell commands (CommandBox). Colors follow VS Code's Dark+
// and Light+ themes; see the .tk-* rules in index.css.

export type TokenKind = "kw" | "ctl" | "str" | "com" | "num" | "fn" | "type" | "param" | "flag" | "plain";
export interface Token {
  kind: TokenKind;
  text: string;
}

const CONTROL = new Set(["import", "from", "as", "for", "while", "if", "elif", "else", "with", "return", "break", "continue", "try", "except", "finally", "raise", "yield", "pass"]);
const KEYWORDS = new Set(["def", "class", "lambda", "in", "is", "not", "and", "or", "None", "True", "False", "global", "del", "assert", "async", "await"]);
const BUILTINS = new Set(["print", "range", "len", "next", "list", "dict", "set", "int", "float", "str", "open", "sum", "min", "max", "zip", "enumerate", "sorted", "isinstance"]);

const PY = /(#[^\n]*)|((?:[rbfRBF]{1,2})?(?:"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'))|(\b\d+(?:\.\d+)?(?:e[-+]?\d+)?\b)|([A-Za-z_]\w*)|(\s+)|([\s\S])/g;

export function highlightPython(code: string): Token[] {
  const out: Token[] = [];
  let depth = 0;
  let m: RegExpExecArray | null;
  PY.lastIndex = 0;
  while ((m = PY.exec(code))) {
    const [text, com, str, num, word, , other] = m;
    if (com) out.push({ kind: "com", text });
    else if (str) out.push({ kind: "str", text });
    else if (num) out.push({ kind: "num", text });
    else if (word) {
      const rest = code.slice(PY.lastIndex);
      const prev = out.length ? out[out.length - 1].text : "";
      let kind: TokenKind = "plain";
      if (CONTROL.has(word)) kind = "ctl";
      else if (KEYWORDS.has(word)) kind = "kw";
      else if (/^\s*\(/.test(rest)) kind = /^[A-Z]/.test(word) ? "type" : "fn";
      else if (depth > 0 && /^\s*=(?!=)/.test(rest)) kind = "param"; // keyword argument: dtype=...
      else if (/^[A-Z][a-z]/.test(word) && prev !== ".") kind = "type";
      else if (BUILTINS.has(word)) kind = "fn";
      out.push({ kind, text });
    } else {
      if (other === "(" || other === "[" || other === "{") depth++;
      if ((other === ")" || other === "]" || other === "}") && depth > 0) depth--;
      out.push({ kind: "plain", text });
    }
  }
  return merge(out);
}

const SH = /("(?:[^"\\]|\\.)*"|'[^']*')|(\s+)|([^\s"']+)/g;

/** One shell command: the program, its options, quoted text and numbers. */
export function highlightShell(cmd: string): Token[] {
  const out: Token[] = [];
  let first = true;
  let m: RegExpExecArray | null;
  SH.lastIndex = 0;
  while ((m = SH.exec(cmd))) {
    const [text, quoted, space, word] = m;
    if (space) out.push({ kind: "plain", text });
    else if (quoted) out.push({ kind: "str", text });
    else if (word) {
      let kind: TokenKind = "plain";
      if (first) kind = "fn";
      else if (/^--?[A-Za-z]/.test(word)) kind = "flag";
      else if (/^\d+(\.\d+)?(e[-+]?\d+)?$/i.test(word)) kind = "num";
      else if (word === "|" || word === "&&") kind = "ctl";
      out.push({ kind, text });
      first = word === "|" || word === "&&";
    }
  }
  return merge(out);
}

/** Joins neighbors of the same kind, so the DOM gets fewer spans. */
function merge(tokens: Token[]): Token[] {
  const out: Token[] = [];
  for (const t of tokens) {
    const last = out[out.length - 1];
    if (last && last.kind === t.kind) last.text += t.text;
    else out.push({ ...t });
  }
  return out;
}
