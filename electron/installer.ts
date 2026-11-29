// "Step 0": installs Python, PyTorch and the backend libraries into <installDir>/runtime with uv.
// Every command is run without a shell, from a fixed list, and shown to the user as-is.
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { HardwareInfo, InstallEvent, InstallPlan, InstallStage, InstallStageId, TorchBuild, TorchCheck } from "../shared/types";
import { cudaBuildFor } from "./hardware";
import { backendDir, runtimeDir, uvBinary, venvPython } from "./paths";

export const PYTHON_VERSION = "3.12";
export const TORCH_VERSION = "2.14.1";
export const TORCH_INDEX = "https://download.pytorch.org/whl";

/** Approximate PyTorch download sizes in bytes, measured from the wheel files. */
export const TORCH_DOWNLOAD: Record<string, number> = {
  "windows-cu130": 1.99e9,
  "windows-cu126": 2.6e9,
  "windows-cpu": 0.124e9,
  "linux-cu130": 3.2e9, // wheel 0.55 GB + NVIDIA runtime libraries
  "linux-cu126": 3.4e9,
  "linux-cpu": 0.196e9,
  "macos-pypi": 0.127e9,
};
export const PYTHON_DOWNLOAD = 0.03e9;
export const LIBS_DOWNLOAD = 0.15e9;
/** Unpacked files take roughly this much more space than the compressed downloads. */
const UNPACK_FACTOR = 1.5; // measured: 2.17 GB download -> 3.2 GB on disk (Windows, CUDA 13.0)

export function torchBuildFor(hw: HardwareInfo): TorchBuild {
  // Development only: test another build on this machine, e.g. LLL_FORCE_TORCH_BUILD=cpu
  const forced = process.env.LLL_FORCE_TORCH_BUILD as TorchBuild | undefined;
  if (forced) return forced;
  if (hw.os === "macos") return "pypi";
  if (hw.profile === "nvidia" && hw.gpu) return cudaBuildFor(hw.gpu) ?? "cpu";
  return "cpu";
}

function quote(a: string) {
  return /[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a;
}

interface StageSpec extends InstallStage {
  args: string[];
  /** A folder on the drive that fills up during this stage (progress = drop in free space). */
  watch: string;
  expectGrowth: number;
}

function stageSpecs(installDir: string, hw: HardwareInfo): { build: TorchBuild; specs: StageSpec[] } {
  const rt = runtimeDir(installDir);
  const py = venvPython(installDir);
  const build = torchBuildFor(hw);
  const torchArgs =
    build === "pypi"
      ? ["pip", "install", "--python", py, `torch==${TORCH_VERSION}`]
      : ["pip", "install", "--python", py, `torch==${TORCH_VERSION}`, "--index-url", `${TORCH_INDEX}/${build}`];
  const torchBytes = TORCH_DOWNLOAD[`${hw.os}-${build}`] ?? 2e9;
  const verify = path.join(backendDir(), "local_llm_lab", "verify_torch.py");

  const specs: StageSpec[] = [
    { id: "python", args: ["python", "install", PYTHON_VERSION, "--no-bin", ...(process.platform === "win32" ? ["--no-registry"] : [])], downloadBytes: PYTHON_DOWNLOAD, watch: rt, expectGrowth: PYTHON_DOWNLOAD * 3, command: "" },
    { id: "venv", args: ["venv", "--python", PYTHON_VERSION, path.join(rt, ".venv")], downloadBytes: 0, watch: rt, expectGrowth: 0, command: "" },
    { id: "torch", args: torchArgs, downloadBytes: torchBytes, watch: rt, expectGrowth: torchBytes * UNPACK_FACTOR, command: "" },
    { id: "libs", args: ["pip", "install", "--python", py, "-r", path.join(backendDir(), "requirements.txt")], downloadBytes: LIBS_DOWNLOAD, watch: rt, expectGrowth: LIBS_DOWNLOAD * UNPACK_FACTOR, command: "" },
    { id: "verify", args: [py, verify], downloadBytes: 0, watch: rt, expectGrowth: 0, command: "" },
  ];
  for (const s of specs) {
    s.command = s.id === "verify" ? `python ${quote(verify)}` : `uv ${s.args.map(quote).join(" ")}`;
  }
  return { build, specs };
}

export function makePlan(installDir: string, hw: HardwareInfo): InstallPlan {
  const { build, specs } = stageSpecs(installDir, hw);
  const totalDownloadBytes = specs.reduce((a, s) => a + s.downloadBytes, 0);
  return {
    profile: hw.profile,
    torchBuild: build,
    torchVersion: TORCH_VERSION,
    pythonVersion: PYTHON_VERSION,
    stages: specs.map(({ id, downloadBytes, command }) => ({ id, downloadBytes, command })),
    totalDownloadBytes,
    totalDiskBytes: Math.round(totalDownloadBytes * UNPACK_FACTOR + 0.2e9),
  };
}

/**
 * Bytes still free on the drive that holds `dir`. Progress is measured as the drop in free space:
 * one cheap system call, and it counts everything the tools write (downloads and unpacked files).
 * Walking thousands of files instead is slow and fails on Windows with "too many open files".
 */
async function freeBytes(dir: string): Promise<number> {
  try {
    const st = await fs.promises.statfs(dir);
    return st.bavail * st.bsize;
  } catch {
    return 0;
  }
}

export function classify(stderr: string): string {
  const s = stderr.toLowerCase();
  if (/no space left|not enough space|os error 112|os error 28/.test(s)) return "error.disk";
  if (/dns|timed out|connection|network|error sending request|tls|certificate/.test(s)) return "error.network";
  if (/access is denied|permission denied|os error 5\b|os error 13\b/.test(s)) return "error.permission";
  return "error.generic";
}

export class Installer {
  private child: ChildProcess | null = null;
  private cancelled = false;

  constructor(private emit: (e: InstallEvent) => void) {}

  cancel() {
    this.cancelled = true;
    this.child?.kill();
  }

  /** Runs all stages in order. Resolves true on success. */
  async run(installDir: string, hw: HardwareInfo): Promise<boolean> {
    this.cancelled = false;
    const rt = runtimeDir(installDir);
    fs.mkdirSync(rt, { recursive: true });
    const env = {
      ...process.env,
      UV_PYTHON_INSTALL_DIR: path.join(rt, "python"),
      UV_CACHE_DIR: path.join(rt, "cache"),
      UV_PYTHON_PREFERENCE: "only-managed", // never touch a Python the user already has
      UV_NO_CONFIG: "1",
      UV_NO_PROGRESS: "1",
      PYTHONUTF8: "1",
    };

    for (const spec of stageSpecs(installDir, hw).specs) {
      if (this.cancelled) return false;
      this.emit({ type: "stage-start", stage: spec.id, command: spec.command });
      const started = Date.now();
      const ok = await this.runStage(spec, env);
      if (!ok) return false;
      this.emit({ type: "stage-done", stage: spec.id, seconds: Math.round((Date.now() - started) / 100) / 10 });
    }
    this.emit({ type: "done" });
    return true;
  }

  private async runStage(spec: StageSpec, env: NodeJS.ProcessEnv): Promise<boolean> {
    const [cmd, args] = spec.id === "verify" ? [spec.args[0], spec.args.slice(1)] : [uvBinary(), spec.args];
    const startFree = spec.expectGrowth > 0 ? await freeBytes(spec.watch) : 0;
    let lastFree = startFree;
    let lastTime = Date.now();
    let stderr = "";

    const timer =
      spec.expectGrowth > 0
        ? setInterval(async () => {
            const free = await freeBytes(spec.watch);
            const now = Date.now();
            const written = Math.max(0, startFree - free);
            // Disk writes include unpacking, so scale back to an approximate download rate.
            const unpack = spec.id === "python" ? 3 : UNPACK_FACTOR;
            const rate = (lastFree - free) / ((now - lastTime) / 1000) / unpack;
            lastFree = free;
            lastTime = now;
            const fraction = Math.min(0.99, written / spec.expectGrowth);
            this.emit({
              type: "progress",
              stage: spec.id,
              bytes: Math.round(fraction * spec.downloadBytes),
              totalBytes: spec.downloadBytes,
              bytesPerSec: Math.max(0, Math.round(rate)),
            });
          }, 1000)
        : null;

    const code = await new Promise<number | null>((resolve) => {
      const child = spawn(cmd, args, { env, windowsHide: true });
      this.child = child;
      const onData = (buf: Buffer, isErr: boolean) => {
        const text = buf.toString("utf8");
        if (isErr) stderr += text;
        for (const line of text.split(/\r?\n/)) {
          if (!line.trim()) continue;
          if (line.startsWith("LLL_VERIFY ")) {
            this.emit({ type: "verified", torch: JSON.parse(line.slice(11)) as TorchCheck });
          } else {
            this.emit({ type: "log", stage: spec.id, line });
          }
        }
      };
      child.stdout?.on("data", (b) => onData(b, false));
      child.stderr?.on("data", (b) => onData(b, true));
      child.on("error", (err) => {
        stderr += String(err);
        resolve(-1);
      });
      child.on("close", (c) => resolve(c));
    });
    if (timer) clearInterval(timer);
    this.child = null;

    if (this.cancelled) return false;
    if (code !== 0) {
      this.emit({ type: "error", stage: spec.id as InstallStageId, messageKey: classify(stderr), detail: stderr.slice(-2000) });
      return false;
    }
    if (spec.downloadBytes > 0) {
      this.emit({ type: "progress", stage: spec.id, bytes: spec.downloadBytes, totalBytes: spec.downloadBytes, bytesPerSec: 0 });
    }
    return true;
  }
}
