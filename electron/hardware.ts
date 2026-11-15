// First hardware probe, done in Node because Python isn't installed yet.
// It only needs to be good enough to pick the right PyTorch build.
import os from "node:os";
import { execFile } from "node:child_process";
import type { GpuInfo, HardwareInfo, TorchBuild } from "../shared/types";

function run(cmd: string, args: string[], timeoutMs = 5000): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs, windowsHide: true }, (err, stdout) => resolve(err ? null : stdout.trim()));
  });
}

async function probeNvidia(): Promise<GpuInfo | null> {
  const out = await run("nvidia-smi", [
    "--query-gpu=name,memory.total,driver_version,compute_cap",
    "--format=csv,noheader,nounits",
  ]);
  if (!out) return null;
  const [name, memMiB, driver, cc] = out.split("\n")[0].split(",").map((s) => s.trim());
  return {
    vendor: "nvidia",
    name,
    memoryGB: Math.round((Number(memMiB) / 1024) * 10) / 10,
    driverVersion: driver,
    computeCapability: cc,
  };
}

/**
 * Which PyTorch build fits this NVIDIA GPU, or null if none does.
 * - CUDA 13.0 needs driver ≥ 580 and a Turing-or-newer GPU (compute capability ≥ 7.5).
 * - CUDA 12.6 runs on older GPUs with driver ≥ 528, but has no kernels for RTX 50-series (12.x).
 */
export function cudaBuildFor(gpu: GpuInfo): TorchBuild | null {
  const driver = parseFloat(gpu.driverVersion ?? "0");
  const cc = parseFloat(gpu.computeCapability ?? "0");
  if (driver >= 580 && cc >= 7.5) return "cu130";
  if (driver >= 528 && cc > 0 && cc < 12) return "cu126";
  return null;
}

export async function probeHardware(): Promise<HardwareInfo> {
  const cpus = os.cpus();
  const base = {
    arch: process.arch,
    cpuModel: (cpus[0]?.model ?? "Unknown CPU").replace(/\s+/g, " ").trim(),
    cpuThreads: cpus.length,
    ramGB: Math.round((os.totalmem() / 2 ** 30) * 10) / 10,
  };

  if (process.platform === "darwin") {
    const version = (await run("sw_vers", ["-productVersion"])) ?? os.release();
    const major = parseInt(version, 10);
    if (process.arch !== "arm64") {
      return { ...base, os: "macos", osVersion: version, gpu: null, profile: "unsupported", noteKey: "note.intelMac" };
    }
    const chip = (await run("sysctl", ["-n", "machdep.cpu.brand_string"])) ?? base.cpuModel;
    const gpu: GpuInfo = { vendor: "apple", name: chip, memoryGB: base.ramGB };
    if (major < 14) {
      return { ...base, os: "macos", osVersion: version, cpuModel: chip, gpu, profile: "unsupported", noteKey: "note.macosTooOld" };
    }
    return { ...base, os: "macos", osVersion: version, cpuModel: chip, gpu, profile: "apple-silicon" };
  }

  const osName = process.platform === "win32" ? "windows" : "linux";
  const osVersion = os.release();
  const gpu = await probeNvidia();
  if (gpu) {
    if (cudaBuildFor(gpu)) return { ...base, os: osName, osVersion, gpu, profile: "nvidia" };
    return { ...base, os: osName, osVersion, gpu, profile: "cpu", noteKey: "note.updateDriver" };
  }
  return { ...base, os: osName, osVersion, gpu: null, profile: "cpu" };
}
