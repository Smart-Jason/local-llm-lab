// Decides whether a command typed in step-by-step setup may run, and how.
// Setup only ever needs uv, the environment's Python and the official uv installer, so anything
// else is refused with a reason the user can read. Allowed commands are run without a shell,
// so quotes, pipes and redirections can't smuggle in a second command.
import fs from "node:fs";
import path from "node:path";

export interface Prepared {
  program: string;
  args: string[];
  /** Set for the example scripts, which load their own copy of the model. */
  loadsModel?: "generate" | "train";
}

export type GuardOutcome = { ok: true; run: Prepared } | { ok: false; reasonKey: string; detail?: string };

export interface GuardContext {
  /** Folder the commands run in; every path a command writes to must be inside it. */
  cwd: string;
  /** The environment's Python, as an absolute path. */
  venvPython: string;
  /** The uv the user installed, or null if it can't be found yet. */
  uv: string | null;
  /** Package names `uv pip install` may install. */
  packages: Set<string>;
  platform: NodeJS.Platform;
}

const UV_INSTALLER = /^https:\/\/astral\.sh\/uv\/(\d+\.\d+\.\d+\/)?install\.(ps1|sh)$/;
const PACKAGE_INDEXES = ["https://download.pytorch.org/whl", "https://pypi.org/simple"];

/** Splits a command line into words, honoring "double" and 'single' quotes. Backslashes stay literal (Windows paths). */
export function tokenize(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quote: '"' | "'" | null = null;
  let has = false;
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
    } else if (/\s/.test(ch)) {
      if (has || cur) out.push(cur);
      cur = "";
      has = false;
    } else {
      cur += ch;
    }
  }
  if (has || cur) out.push(cur);
  return out;
}

function inside(dir: string, p: string, platform: NodeJS.Platform) {
  const norm = (s: string) => (platform === "win32" ? s.toLowerCase() : s);
  const full = norm(path.resolve(dir, p));
  const base = norm(path.resolve(dir));
  return full === base || full.startsWith(base + path.sep);
}

function samePath(a: string, b: string, platform: NodeJS.Platform) {
  const strip = (s: string) => {
    let r = path.resolve(s);
    if (platform === "win32") r = r.toLowerCase().replace(/\.exe$/, "");
    return r;
  };
  return strip(a) === strip(b);
}

/** The official uv installer, typed the way its website shows it. */
function installer(line: string, platform: NodeJS.Platform): GuardOutcome | null {
  const s = line.trim().replace(/\s+/g, " ");
  if (platform === "win32") {
    const m = s.match(/^(?:powershell(?:\.exe)?(?: -[a-z]+(?: bypass)?)* )?["']?(?:irm|invoke-restmethod) (\S+) ?\| ?(?:iex|invoke-expression)["']?$/i);
    if (!m) return null;
    if (!UV_INSTALLER.test(m[1]) || !m[1].endsWith(".ps1")) return { ok: false, reasonKey: "untrustedSource", detail: m[1] };
    return { ok: true, run: { program: "powershell.exe", args: ["-NoProfile", "-ExecutionPolicy", "ByPass", "-Command", `irm ${m[1]} | iex`] } };
  }
  const m = s.match(/^(?:curl(?: -[a-zA-Z]+)*|wget(?: -[a-zA-Z]+)*) (\S+) ?\| ?(?:sh|bash)$/);
  if (!m) return null;
  if (!UV_INSTALLER.test(m[1]) || !m[1].endsWith(".sh")) return { ok: false, reasonKey: "untrustedSource", detail: m[1] };
  const fetcher = s.startsWith("wget") ? `wget -qO- ${m[1]}` : `curl -LsSf ${m[1]}`;
  return { ok: true, run: { program: "/bin/sh", args: ["-c", `${fetcher} | sh`] } };
}

/** The bare package name in a requirement such as `torch==2.14.1` or `uvicorn[standard]`. */
function packageName(spec: string) {
  return spec.split(/[=<>!~;[ @]/)[0].trim().toLowerCase().replace(/_/g, "-");
}

function checkPipInstall(args: string[], ctx: GuardContext): GuardOutcome | null {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const [flag, inline] = a.startsWith("--") && a.includes("=") ? [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)] : [a, undefined];
    const value = () => inline ?? args[++i] ?? "";
    switch (flag) {
      case "--python":
      case "-p": {
        const p = value();
        if (!inside(ctx.cwd, p, ctx.platform)) return { ok: false, reasonKey: "outsideFolder", detail: p };
        break;
      }
      case "-r":
      case "--requirement": {
        const f = value();
        if (path.basename(f) !== "requirements.txt" || !inside(ctx.cwd, f, ctx.platform)) return { ok: false, reasonKey: "unknownFile", detail: f };
        break;
      }
      case "--index-url":
      case "-i":
      case "--extra-index-url":
      case "--default-index":
      case "--index": {
        const url = value().replace(/\/+$/, "");
        if (!PACKAGE_INDEXES.some((ok) => url === ok || url.startsWith(ok + "/"))) return { ok: false, reasonKey: "untrustedSource", detail: url };
        break;
      }
      case "--reinstall":
      case "--upgrade":
      case "-U":
      case "--no-cache":
      case "--quiet":
      case "-q":
      case "--verbose":
      case "-v":
        break;
      default: {
        if (a.startsWith("-")) return { ok: false, reasonKey: "unknownOption", detail: a };
        if (/[\\/:]/.test(a)) return { ok: false, reasonKey: "untrustedSource", detail: a };
        if (!ctx.packages.has(packageName(a))) return { ok: false, reasonKey: "unknownPackage", detail: a };
      }
    }
  }
  return null;
}

export function guard(line: string, ctx: GuardContext): GuardOutcome {
  const text = line.trim();
  if (!text) return { ok: false, reasonKey: "empty" };
  if (/(^|\s)(sudo|su|runas|doas)(\s|$)/i.test(text)) return { ok: false, reasonKey: "admin" };

  const inst = installer(text, ctx.platform);
  if (inst) return inst;
  if (/[;&|<>`]|\$\(/.test(text)) return { ok: false, reasonKey: "operators" };

  const words = tokenize(text);
  const [first, ...rest] = words;
  const name = path.basename(first).toLowerCase().replace(/\.exe$/, "");

  // uv
  if (name === "uv" && !/[\\/]/.test(first)) {
    if (!ctx.uv) return { ok: false, reasonKey: "uvMissing" };
    const [sub, sub2] = rest;
    const run = { ok: true as const, run: { program: ctx.uv, args: rest } };
    if (rest.length === 0 || ["--version", "-V", "version", "help", "--help"].includes(sub)) return run;
    if (sub === "python" && ["install", "list", "find", "dir"].includes(sub2)) return run;
    if (sub === "venv") {
      const target = rest.slice(1).find((a, i, all) => !a.startsWith("-") && all[i - 1] !== "--python" && all[i - 1] !== "-p") ?? ".venv";
      if (!inside(ctx.cwd, target, ctx.platform)) return { ok: false, reasonKey: "outsideFolder", detail: target };
      return run;
    }
    if (sub === "pip" && ["list", "show", "freeze", "check", "tree"].includes(sub2)) return run;
    if (sub === "pip" && sub2 === "install") return checkPipInstall(rest.slice(2), ctx) ?? run;
    return { ok: false, reasonKey: "notAllowed", detail: `uv ${rest.slice(0, 2).join(" ")}` };
  }

  // The environment's own Python
  if (name === "python" || name === "python3") {
    if (!/[\\/]/.test(first)) return { ok: false, reasonKey: "systemPython" };
    const program = path.resolve(ctx.cwd, first);
    if (!samePath(program, ctx.venvPython, ctx.platform)) return { ok: false, reasonKey: "systemPython" };
    const allowed = rest.length === 1 && (["--version", "-V"].includes(rest[0]) || (path.basename(rest[0]) === "verify_torch.py" && inside(ctx.cwd, rest[0], ctx.platform)));
    if (!allowed) return { ok: false, reasonKey: "pythonArgs" };
    if (!fs.existsSync(ctx.venvPython)) return { ok: false, reasonKey: "noVenv" };
    return { ok: true, run: { program: ctx.venvPython, args: rest } };
  }

  // Read-only GPU report: handy for checking the driver before installing PyTorch.
  if (name === "nvidia-smi" && (rest.length === 0 || (rest.length === 1 && rest[0] === "-L"))) {
    return { ok: true, run: { program: "nvidia-smi", args: rest } };
  }

  return { ok: false, reasonKey: "notAllowed", detail: first };
}

/* ------------------------------------------------------------------ lab console
   After setup, the console in the Run and Train views runs in the install folder with the lab's
   environment on PATH (as if it were activated). It accepts four kinds of command: downloading a
   preset model with hf, hashing a model file with the system's own tool, and the two example scripts. */

export interface LabContext {
  /** The install folder; commands run here. */
  cwd: string;
  venvPython: string;
  /** The environment's scripts folder (Scripts on Windows, bin elsewhere). */
  venvBin: string;
  presets: { id: string; repo: string; revision: string }[];
  datasets: Set<string>;
  platform: NodeJS.Platform;
}

type Spec = Record<string, "value" | "flag" | "multi">;

/** Splits arguments into positionals and known options; anything unknown is refused. */
function parseArgs(args: string[], spec: Spec): { pos: string[]; opts: Record<string, string[]> } | { bad: string } {
  const pos: string[] = [];
  const opts: Record<string, string[]> = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith("-") || /^-\d/.test(a)) {
      pos.push(a);
      continue;
    }
    const [flag, inline] = a.includes("=") ? [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)] : [a, undefined];
    const kind = spec[flag];
    if (!kind) return { bad: flag };
    if (kind === "flag") opts[flag] = ["1"];
    else {
      const v = inline ?? args[++i];
      if (v === undefined) return { bad: flag };
      opts[flag] = kind === "multi" ? [...(opts[flag] ?? []), v] : [v];
    }
  }
  return { pos, opts };
}

function numberIn(v: string | undefined, min: number, max: number, int = true) {
  if (v === undefined) return true;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max && (!int || Number.isInteger(n));
}

export function guardLab(line: string, ctx: LabContext): GuardOutcome {
  const text = line.trim();
  if (!text) return { ok: false, reasonKey: "empty" };
  if (/(^|\s)(sudo|su|runas|doas)(\s|$)/i.test(text)) return { ok: false, reasonKey: "admin" };
  if (/[;&|<>`]|\$\(/.test(text)) return { ok: false, reasonKey: "operators" };

  const [first, ...rest] = tokenize(text);
  const name = path.basename(first).toLowerCase().replace(/\.exe$/, "");
  const models = path.join(ctx.cwd, "models");
  const win = ctx.platform === "win32";

  if (name === "hf" && !/[\\/]/.test(first)) {
    if (rest[0] !== "download") return { ok: false, reasonKey: "hfOnlyDownload" };
    const parsed = parseArgs(rest.slice(1), { "--revision": "value", "--include": "multi", "--exclude": "multi", "--local-dir": "value", "--max-workers": "value", "--quiet": "flag", "-q": "flag", "--force-download": "flag" });
    if ("bad" in parsed) return { ok: false, reasonKey: "unknownOption", detail: parsed.bad };
    const [repo, ...files] = parsed.pos;
    const preset = ctx.presets.find((p) => p.repo.toLowerCase() === (repo ?? "").toLowerCase());
    if (!preset) return { ok: false, reasonKey: "notPreset", detail: repo ?? "" };
    if (files.some((f) => /[\\/:]|\.\./.test(f))) return { ok: false, reasonKey: "unknownFile", detail: files.join(" ") };
    const rev = parsed.opts["--revision"]?.[0];
    if (!rev) return { ok: false, reasonKey: "needsRevision" };
    if (rev !== preset.revision) return { ok: false, reasonKey: "wrongRevision", detail: rev };
    const dir = parsed.opts["--local-dir"]?.[0];
    if (!dir) return { ok: false, reasonKey: "needsLocalDir" };
    if (!inside(models, path.resolve(ctx.cwd, dir), ctx.platform) || samePath(models, path.resolve(ctx.cwd, dir), ctx.platform)) return { ok: false, reasonKey: "outsideModels", detail: dir };
    if (!numberIn(parsed.opts["--max-workers"]?.[0], 1, 16)) return { ok: false, reasonKey: "badValue", detail: "--max-workers" };
    return { ok: true, run: { program: path.join(ctx.venvBin, win ? "hf.exe" : "hf"), args: rest } };
  }

  // The system's own SHA-256 tools, on a file inside the models folder only.
  const hashFile = (f: string | undefined): GuardOutcome | null => (f && inside(models, path.resolve(ctx.cwd, f), ctx.platform) ? null : { ok: false, reasonKey: "outsideModels", detail: f ?? "" });
  if (name === "certutil" && win) {
    if (rest.length !== 3 || rest[0].toLowerCase() !== "-hashfile" || rest[2].toUpperCase() !== "SHA256") return { ok: false, reasonKey: "hashOnly" };
    return hashFile(rest[1]) ?? { ok: true, run: { program: "certutil.exe", args: rest } };
  }
  if (name === "shasum" && !win) {
    if (rest.length !== 3 || rest[0] !== "-a" || rest[1] !== "256") return { ok: false, reasonKey: "hashOnly" };
    return hashFile(rest[2]) ?? { ok: true, run: { program: "shasum", args: rest } };
  }
  if (name === "sha256sum" && !win) {
    if (rest.length !== 1) return { ok: false, reasonKey: "hashOnly" };
    return hashFile(rest[0]) ?? { ok: true, run: { program: "sha256sum", args: rest } };
  }

  if (name === "python" || name === "python3") {
    // Bare "python" means the environment's Python here, because the environment is on PATH.
    if (/[\\/]/.test(first) && !samePath(path.resolve(ctx.cwd, first), ctx.venvPython, ctx.platform)) return { ok: false, reasonKey: "systemPython" };
    if (rest.length === 1 && ["--version", "-V"].includes(rest[0])) return { ok: true, run: { program: ctx.venvPython, args: rest } };
    const script = rest[0] ? path.resolve(ctx.cwd, rest[0]) : "";
    const examples = path.join(ctx.cwd, "examples");
    const which = ["generate.py", "train_lora.py"].find((s) => samePath(script, path.join(examples, s), ctx.platform));
    if (!which) return { ok: false, reasonKey: "notExample" };
    const spec: Spec =
      which === "generate.py"
        ? { "--model": "value", "--prompt": "value", "--max-new-tokens": "value", "--temperature": "value", "--top": "value" }
        : { "--model": "value", "--dataset": "value", "--steps": "value", "--batch-size": "value", "--lr": "value", "--rank": "value" };
    const parsed = parseArgs(rest.slice(1), spec);
    if ("bad" in parsed) return { ok: false, reasonKey: "unknownOption", detail: parsed.bad };
    if (parsed.pos.length) return { ok: false, reasonKey: "unknownOption", detail: parsed.pos[0] };
    const o = (k: string) => parsed.opts[k]?.[0];
    const model = o("--model");
    if (!model) return { ok: false, reasonKey: "needsModel" };
    const modelPath = path.resolve(ctx.cwd, model);
    if (!inside(models, modelPath, ctx.platform) || samePath(models, modelPath, ctx.platform)) return { ok: false, reasonKey: "outsideModels", detail: model };
    if (!fs.existsSync(path.join(modelPath, "config.json"))) return { ok: false, reasonKey: "modelMissing", detail: model };
    const limits: [string, number, number, boolean][] =
      which === "generate.py"
        ? [["--max-new-tokens", 1, 512, true], ["--temperature", 0, 2, false], ["--top", 1, 20, true]]
        : [["--steps", 1, 1000, true], ["--batch-size", 1, 32, true], ["--lr", 1e-6, 1e-2, false], ["--rank", 1, 64, true]];
    for (const [k, min, max, int] of limits) if (!numberIn(o(k), min, max, int)) return { ok: false, reasonKey: "badValue", detail: k };
    if (which === "train_lora.py" && o("--dataset") && !ctx.datasets.has(o("--dataset")!)) return { ok: false, reasonKey: "badValue", detail: o("--dataset") };
    return { ok: true, run: { program: ctx.venvPython, args: rest, loadsModel: which === "generate.py" ? "generate" : "train" } };
  }

  return { ok: false, reasonKey: "labNotAllowed", detail: first };
}
