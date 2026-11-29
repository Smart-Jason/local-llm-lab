// Step-by-step setup. The user installs uv themselves, then types (or pastes) one command per step.
// The app writes the right command for this machine, guards what is typed, runs it, and then
// checks the result on its own: it asks the computer what is now true rather than reading the
// command, so any correct way of doing a step passes.
import { execFile, execFileSync, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MODELS } from "../shared/presets";
import type { GuardResult, HardwareInfo, ManualPlan, ManualStepId, RunEvent, RunScope, StepCheck, TorchCheck } from "../shared/types";
import { backendState } from "./backend";
import { guard, guardLab, type GuardOutcome } from "./guard";
import { LIBS_DOWNLOAD, PYTHON_DOWNLOAD, PYTHON_VERSION, TORCH_DOWNLOAD, TORCH_INDEX, TORCH_VERSION, torchBuildFor } from "./installer";
import { backendDir, resourcesRoot, runtimeDir, uvBinary, venvPython } from "./paths";

/** The uv release the instructions pin, the same one the app ships for automatic setup. */
export const UV_VERSION = "0.13.8";
const win = process.platform === "win32";

/** Modules the lab's backend imports; the libraries step passes when all of them load. */
const BACKEND_MODULES = ["fastapi", "uvicorn", "psutil", "transformers", "peft", "accelerate", "langgraph", "langchain_openai"];

function exec(cmd: string, args: string[], opts: { cwd?: string; timeoutMs?: number; env?: NodeJS.ProcessEnv } = {}): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd: opts.cwd, timeout: opts.timeoutMs ?? 60_000, windowsHide: true, env: opts.env ?? process.env, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      const code = err ? (typeof (err as NodeJS.ErrnoException).code === "number" ? Number((err as NodeJS.ErrnoException).code) : 1) : 0;
      resolve({ code, stdout: String(stdout), stderr: String(stderr) || (err && !stdout ? String(err.message) : "") });
    });
  });
}

/** Windows' console code page (GBK on Chinese Windows), which Windows PowerShell and cmd write in. */
let oemEncoding: string | null = null;
function consoleEncoding(): string {
  if (oemEncoding) return oemEncoding;
  let cp = "";
  try {
    cp = execFileSync("reg", ["query", "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Nls\\CodePage", "/v", "OEMCP"], { encoding: "utf8", windowsHide: true }).match(/OEMCP\s+REG_SZ\s+(\d+)/)?.[1] ?? "";
  } catch {
    /* keep the default below */
  }
  const names: Record<string, string> = { "936": "gbk", "950": "big5", "932": "shift_jis", "949": "euc-kr", "866": "ibm866", "65001": "utf-8" };
  return (oemEncoding = names[cp] ?? "windows-1252");
}

/**
 * Decodes a command's output. uv and Python write UTF-8; Windows PowerShell writes the console code page,
 * so a stream that turns out not to be UTF-8 is read in that code page from then on.
 */
function outputDecoder(): (buf: Buffer) => string {
  const utf8 = new TextDecoder("utf-8", { fatal: win });
  let fallback: TextDecoder | null = null;
  return (buf) => {
    if (fallback) return fallback.decode(buf, { stream: true });
    try {
      return utf8.decode(buf, { stream: true });
    } catch {
      fallback = new TextDecoder(consoleEncoding());
      return fallback.decode(buf, { stream: true });
    }
  };
}

/**
 * The uv the user installed. The installer puts it in ~/.local/bin and adds that to PATH, but a PATH
 * change only reaches newly started programs, so look there first, then on the current PATH.
 * The copy bundled with the app does not count: installing uv is part of the lesson.
 */
export async function findUserUv(): Promise<string | null> {
  const exe = win ? "uv.exe" : "uv";
  const dirs = [process.env.UV_INSTALL_DIR, process.env.XDG_BIN_HOME, path.join(os.homedir(), ".local", "bin"), path.join(os.homedir(), ".cargo", "bin")].filter(Boolean) as string[];
  for (const d of dirs) {
    const p = path.join(d, exe);
    if (fs.existsSync(p)) return p;
  }
  const r = await exec(win ? "where.exe" : "which", ["uv"], { timeoutMs: 5000 });
  const found = r.code === 0 ? r.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean) : undefined;
  if (found && path.resolve(found) !== path.resolve(uvBinary())) return found;
  return null;
}

function relPython() {
  return win ? ".venv\\Scripts\\python" : ".venv/bin/python";
}

export function manualPlan(installDir: string, hw: HardwareInfo): ManualPlan {
  const build = torchBuildFor(hw);
  const torchCmd = `uv pip install --python .venv torch==${TORCH_VERSION}` + (build === "pypi" ? "" : ` --index-url ${TORCH_INDEX}/${build}`);
  const uvCmd = win
    ? `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/${UV_VERSION}/install.ps1 | iex"`
    : `curl -LsSf https://astral.sh/uv/${UV_VERSION}/install.sh | sh`;
  return {
    cwd: runtimeDir(installDir),
    shell: win ? "powershell" : "sh",
    torchBuild: build,
    steps: [
      { id: "uv", command: uvCmd, downloadBytes: 0.02e9 },
      // --no-bin / --no-registry: no python3.12 shortcut in ~/.local/bin and no Windows registry entry, so the folder holds it all.
      { id: "python", command: `uv python install ${PYTHON_VERSION} --no-bin${process.platform === "win32" ? " --no-registry" : ""}`, downloadBytes: PYTHON_DOWNLOAD },
      { id: "venv", command: `uv venv .venv --python ${PYTHON_VERSION}`, downloadBytes: 0 },
      { id: "torch", command: torchCmd, downloadBytes: TORCH_DOWNLOAD[`${hw.os}-${build}`] ?? 2e9 },
      { id: "libs", command: "uv pip install --python .venv -r requirements.txt", downloadBytes: LIBS_DOWNLOAD },
      { id: "verify", command: `${relPython()} verify_torch.py`, downloadBytes: 0 },
    ],
  };
}

/** Creates the working folder and puts the two files the commands refer to in it. */
export function prepareFolder(installDir: string) {
  const cwd = runtimeDir(installDir);
  fs.mkdirSync(cwd, { recursive: true });
  fs.copyFileSync(path.join(backendDir(), "requirements.txt"), path.join(cwd, "requirements.txt"));
  fs.copyFileSync(path.join(backendDir(), "local_llm_lab", "verify_torch.py"), path.join(cwd, "verify_torch.py"));
}

/** The example scripts, copied into the install folder so their paths are short and the user can open them. */
function prepareLab(installDir: string) {
  const src = path.join(resourcesRoot(), "examples");
  const dst = path.join(installDir, "examples");
  fs.mkdirSync(dst, { recursive: true });
  for (const f of ["generate.py", "train_lora.py"]) {
    if (fs.existsSync(path.join(src, f))) fs.copyFileSync(path.join(src, f), path.join(dst, f));
  }
}

export function datasetsDir() {
  return path.join(resourcesRoot(), "datasets", "presets");
}

function datasetIds(): Set<string> {
  try {
    return new Set(fs.readdirSync(datasetsDir()).filter((d) => fs.existsSync(path.join(datasetsDir(), d, "meta.json"))));
  } catch {
    return new Set();
  }
}

/** Package names the libraries step may install: PyTorch plus whatever requirements.txt lists. */
function allowedPackages(): Set<string> {
  const names = new Set(["torch"]);
  try {
    for (const line of fs.readFileSync(path.join(backendDir(), "requirements.txt"), "utf8").split(/\r?\n/)) {
      const l = line.trim();
      if (!l || l.startsWith("#")) continue;
      names.add(l.split(/[=<>!~;[ ]/)[0].toLowerCase().replace(/_/g, "-"));
    }
  } catch {
    /* fall back to torch only */
  }
  return names;
}

function parseVerify(stdout: string): TorchCheck | null {
  const line = stdout.split(/\r?\n/).find((l) => l.startsWith("LLL_VERIFY "));
  try {
    return line ? (JSON.parse(line.slice(11)) as TorchCheck) : null;
  } catch {
    return null;
  }
}

type Release = { action: "none" | "busy" } | Extract<RunEvent, { type: "memory" }>;

/** Asks the running engine to make room before an example script loads its own copy of the model.
    The script is a separate process and can't use the engine's copy, so if both won't fit in
    memory the engine unloads its copy. Without a running engine there is nothing to free. */
async function releaseEngine(kind: "generate" | "train"): Promise<Release> {
  const st = backendState();
  if (st.status !== "running" || !st.url) return { action: "none" };
  try {
    const r = await fetch(`${st.url}/api/models/release`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return { action: "none" };
    const j = (await r.json()) as Omit<Extract<RunEvent, { type: "memory" }>, "type"> | { action: "none" | "busy" };
    return j.action === "kept" || j.action === "freed" ? { type: "memory", ...j } : { action: j.action };
  } catch {
    return { action: "none" };
  }
}

export class ManualSetup {
  private child: ChildProcess | null = null;

  constructor(
    private emit: (e: RunEvent) => void,
    private installDir: () => string,
    private hardware: () => Promise<HardwareInfo>,
  ) {}

  private async env(scope: RunScope = "setup"): Promise<NodeJS.ProcessEnv> {
    const dir = this.installDir();
    const uv = await findUserUv();
    const extra = [scope === "lab" ? path.dirname(venvPython(dir)) : null, uv ? path.dirname(uv) : null].filter(Boolean) as string[];
    const PATH = [...extra, process.env.PATH ?? ""].join(path.delimiter);
    const rt = runtimeDir(dir);
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PATH,
      PYTHONUTF8: "1",
      NO_COLOR: "1",
      // Same as one-click setup: uv keeps its Python and its download cache inside the lab's folder,
      // so deleting that folder removes everything setup installed.
      UV_PYTHON_INSTALL_DIR: path.join(rt, "python"),
      UV_CACHE_DIR: path.join(rt, "cache"),
      UV_NO_CONFIG: "1",
    };
    // Started from a PowerShell 7 terminal, the app inherits PowerShell 7's module path. Windows PowerShell
    // (which runs the uv installer) would then load PowerShell 7's modules and fail; without it, it uses its own.
    if (win) delete env.PSModulePath;
    if (scope === "lab") {
      // The same places the lab's engine uses, so files land where the app looks for them.
      Object.assign(env, { VIRTUAL_ENV: path.dirname(path.dirname(venvPython(dir))), HF_HOME: path.join(dir, "models", "hf"), HF_HUB_DISABLE_TELEMETRY: "1", LLL_DATASETS_DIR: datasetsDir() });
    }
    return env;
  }

  stop() {
    this.child?.kill();
  }

  async run(line: string, scope: RunScope = "setup"): Promise<GuardResult> {
    if (this.child) return { ok: false, reasonKey: "busy" };
    const dir = this.installDir();
    let cwd: string;
    let outcome: GuardOutcome;
    if (scope === "lab") {
      cwd = dir;
      prepareLab(dir);
      outcome = guardLab(line, { cwd, venvPython: venvPython(dir), venvBin: path.dirname(venvPython(dir)), presets: MODELS, datasets: datasetIds(), platform: process.platform });
    } else {
      cwd = runtimeDir(dir);
      // Puts back the folder and the two files the commands refer to, in case the folder was deleted meanwhile.
      prepareFolder(dir);
      outcome = guard(line, { cwd, venvPython: venvPython(dir), uv: await findUserUv(), packages: allowedPackages(), platform: process.platform });
    }
    if (!outcome.ok) return { ok: false, reasonKey: outcome.reasonKey, detail: outcome.detail };

    if (outcome.run.loadsModel) {
      const rel = await releaseEngine(outcome.run.loadsModel);
      if (rel.action === "busy") return { ok: false, reasonKey: "engineBusy" };
      if ("type" in rel) this.emit(rel);
    }
    if (this.child) return { ok: false, reasonKey: "busy" };

    const started = Date.now();
    const child = spawn(outcome.run.program, outcome.run.args, { cwd, env: await this.env(scope), windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    this.child = child;
    const decode = outputDecoder();
    const onData = (buf: Buffer) => {
      for (const seg of decode(buf).split(/\r?\n/)) {
        // Progress bars redraw one line with \r: show only its latest state, in place.
        const parts = seg.split("\r").filter((x) => x.trim());
        const l = parts[parts.length - 1];
        if (l && !l.startsWith("LLL_VERIFY ")) this.emit({ type: "output", line: l, replace: seg.includes("\r") });
      }
    };
    child.stdout?.on("data", onData);
    child.stderr?.on("data", onData);
    child.on("error", (err) => this.emit({ type: "output", line: String(err.message) }));
    child.on("close", (code) => {
      this.child = null;
      this.emit({ type: "exit", code, seconds: Math.round((Date.now() - started) / 100) / 10 });
    });
    return { ok: true };
  }

  /** The last gate before the lab uses this environment: every library is present and PyTorch runs. */
  async ready(): Promise<boolean> {
    const py = venvPython(this.installDir());
    if (!fs.existsSync(py)) return false;
    const code = `import importlib.util, sys
sys.exit(any(importlib.util.find_spec(m) is None for m in ${JSON.stringify(BACKEND_MODULES)}))`;
    const [libs, torch] = await Promise.all([exec(py, ["-c", code], { env: await this.env() }), this.check("verify")]);
    return libs.code === 0 && torch.ok;
  }

  /** Asks the computer whether a step's result is in place, whatever command produced it. */
  async check(step: ManualStepId): Promise<StepCheck> {
    const dir = this.installDir();
    const cwd = runtimeDir(dir);
    const py = venvPython(dir);
    const env = await this.env();
    const uv = await findUserUv();

    switch (step) {
      case "uv": {
        if (!uv) return { ok: false, messageKey: "uvMissing" };
        const r = await exec(uv, ["--version"], { env });
        return r.code === 0 ? { ok: true, messageKey: "uvOk", vars: { version: r.stdout.trim().split(" ")[1] ?? "", path: uv } } : { ok: false, messageKey: "uvBroken" };
      }
      case "python": {
        if (!uv) return { ok: false, messageKey: "uvMissing" };
        // --system skips the .venv in this folder, which would otherwise be found first.
        const r = await exec(uv, ["python", "find", PYTHON_VERSION, "--managed-python", "--system"], { env, cwd });
        return r.code === 0 ? { ok: true, messageKey: "pythonOk", vars: { version: PYTHON_VERSION, path: r.stdout.trim() } } : { ok: false, messageKey: "pythonMissing", vars: { version: PYTHON_VERSION } };
      }
      case "venv": {
        if (!fs.existsSync(py)) return { ok: false, messageKey: "venvMissing" };
        const r = await exec(py, ["--version"], { env });
        const version = (r.stdout || r.stderr).trim().replace(/^Python\s*/, "");
        if (r.code !== 0) return { ok: false, messageKey: "venvBroken" };
        if (!version.startsWith(PYTHON_VERSION)) return { ok: false, messageKey: "venvWrongPython", vars: { version, want: PYTHON_VERSION } };
        return { ok: true, messageKey: "venvOk", vars: { version } };
      }
      case "torch":
      case "verify": {
        if (!fs.existsSync(py)) return { ok: false, messageKey: "venvMissing" };
        const r = await exec(py, [path.join(backendDir(), "local_llm_lab", "verify_torch.py")], { env, timeoutMs: 120_000 });
        const torch = parseVerify(r.stdout);
        if (!torch) return { ok: false, messageKey: /No module named 'torch'/.test(r.stderr) ? "torchMissing" : "torchBroken" };
        const build = torchBuildFor(await this.hardware());
        const wantsGpu = build !== "cpu";
        if (build.startsWith("cu") && torch.torchVersion.includes("+cpu")) return { ok: false, messageKey: "torchCpuBuild", vars: { build }, torch };
        const ok: StepCheck = { ok: true, messageKey: torch.device === "cpu" ? "torchOkCpu" : "torchOk", vars: { version: torch.torchVersion, device: torch.deviceName }, torch };
        if (wantsGpu && torch.device === "cpu") ok.warningKey = "gpuUnused";
        return ok;
      }
      case "libs": {
        if (!fs.existsSync(py)) return { ok: false, messageKey: "venvMissing" };
        const code = [
          "import importlib.util",
          `missing = [m for m in ${JSON.stringify(BACKEND_MODULES)} if importlib.util.find_spec(m) is None]`,
          "print('MISSING ' + ','.join(missing))",
          "if not missing:",
          "    import transformers, peft",
          "    print('VERSIONS', transformers.__version__, peft.__version__)",
        ].join("\n");
        const r = await exec(py, ["-c", code], { env, timeoutMs: 120_000 });
        const lines = r.stdout.split(/\r?\n/);
        const missing = lines.find((l) => l.startsWith("MISSING "))?.slice(8).trim();
        const versions = lines.find((l) => l.startsWith("VERSIONS "))?.split(" ") ?? [];
        if (missing) return { ok: false, messageKey: "libsMissing", vars: { names: missing.split(",").join(", ") } };
        if (r.code !== 0 || versions.length < 3) return { ok: false, messageKey: "libsBroken" };
        return { ok: true, messageKey: "libsOk", vars: { transformers: versions[1], peft: versions[2] } };
      }
    }
  }
}
