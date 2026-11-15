// A fake bridge so the UI runs in a normal browser: for UI development and the hosted demo.
// Add ?hw=cpu, ?hw=cpu-small, ?hw=mac or ?hw=intel-mac to the URL to try other machines.
// Add ?backend=http://127.0.0.1:8766 to drive a real Python backend from the browser (development).
import type { HardwareInfo, InstallEvent, InstallPlan, InstallStageId, LabBridge, Settings } from "@shared/types";

const params = new URLSearchParams(location.search);
const hwKind = params.get("hw") ?? "nvidia";
const realBackend = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(params.get("backend") ?? "") ? params.get("backend")! : "";

const MACHINES: Record<string, HardwareInfo> = {
  nvidia: {
    os: "windows", osVersion: "10.0.26200", arch: "x64", cpuModel: "Intel(R) Core(TM) Ultra 9 275HX", cpuThreads: 24, ramGB: 31.5,
    gpu: { vendor: "nvidia", name: "NVIDIA GeForce RTX 5070 Ti Laptop GPU", memoryGB: 11.9, driverVersion: "616.56", computeCapability: "12.0" },
    profile: "nvidia",
  },
  cpu: { os: "windows", osVersion: "10.0.22631", arch: "x64", cpuModel: "AMD Ryzen 7 7730U", cpuThreads: 16, ramGB: 15.3, gpu: null, profile: "cpu" },
  "cpu-small": { os: "linux", osVersion: "6.8.0", arch: "x64", cpuModel: "Intel(R) Core(TM) i5-8250U", cpuThreads: 8, ramGB: 7.7, gpu: null, profile: "cpu" },
  mac: {
    os: "macos", osVersion: "15.3", arch: "arm64", cpuModel: "Apple M3", cpuThreads: 8, ramGB: 16,
    gpu: { vendor: "apple", name: "Apple M3", memoryGB: 16 }, profile: "apple-silicon",
  },
  "intel-mac": { os: "macos", osVersion: "13.6", arch: "x64", cpuModel: "Intel Core i7", cpuThreads: 8, ramGB: 16, gpu: null, profile: "unsupported", noteKey: "note.intelMac" },
};
const hardware = MACHINES[hwKind] ?? MACHINES.nvidia;

const SETTINGS_KEY = "lll-mock-settings";
function load(): Settings {
  try {
    return { language: null, theme: "system", installDir: null, runtimeReady: false, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    return { language: null, theme: "system", installDir: null, runtimeReady: false };
  }
}
function save(patch: Partial<Settings>) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...load(), ...patch }));
  } catch {
    /* storage unavailable: settings just won't persist */
  }
}

const defaultDir = hardware.os === "windows" ? "C:\\Users\\you\\AppData\\Local\\LocalLLMLab" : "/Users/you/Library/Application Support/LocalLLMLab";

function plan(): InstallPlan {
  const build = hardware.os === "macos" ? "pypi" : hardware.profile === "nvidia" ? "cu130" : "cpu";
  const torchBytes = build === "cu130" ? 1.99e9 : build === "pypi" ? 0.127e9 : 0.124e9;
  const dir = load().installDir ?? defaultDir;
  const py = hardware.os === "windows" ? `${dir}\\runtime\\.venv\\Scripts\\python.exe` : `${dir}/runtime/.venv/bin/python`;
  const q = (s: string) => (/\s/.test(s) ? `"${s}"` : s);
  const stages = [
    { id: "python" as const, downloadBytes: 0.03e9, command: "uv python install 3.12" },
    { id: "venv" as const, downloadBytes: 0, command: `uv venv --python 3.12 ${q(`${dir}/runtime/.venv`)}` },
    { id: "torch" as const, downloadBytes: torchBytes, command: `uv pip install --python ${q(py)} torch==2.14.1${build === "pypi" ? "" : ` --index-url https://download.pytorch.org/whl/${build}`}` },
    { id: "libs" as const, downloadBytes: 0.15e9, command: `uv pip install --python ${q(py)} -r backend/requirements.txt` },
    { id: "verify" as const, downloadBytes: 0, command: "python backend/local_llm_lab/verify_torch.py" },
  ];
  const total = stages.reduce((a, s) => a + s.downloadBytes, 0);
  return { profile: hardware.profile, torchBuild: build, torchVersion: "2.14.1", pythonVersion: "3.12", stages, totalDownloadBytes: total, totalDiskBytes: Math.round(total * 2.2 + 0.2e9) };
}

const listeners = new Set<(e: InstallEvent) => void>();
const emit = (e: InstallEvent) => listeners.forEach((l) => l(e));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let cancelled = false;

async function simulateInstall() {
  cancelled = false;
  const p = plan();
  const durations: Record<InstallStageId, number> = { python: 2500, venv: 1200, torch: 9000, libs: 4000, verify: 2000 };
  for (const s of p.stages) {
    if (cancelled) return;
    emit({ type: "stage-start", stage: s.id, command: s.command });
    const steps = Math.max(1, Math.round(durations[s.id] / 500));
    for (let i = 1; i <= steps; i++) {
      await sleep(500);
      if (cancelled) return;
      if (s.downloadBytes) {
        emit({ type: "progress", stage: s.id, bytes: Math.round((s.downloadBytes * i) / steps), totalBytes: s.downloadBytes, bytesPerSec: Math.round(s.downloadBytes / (durations[s.id] / 1000)) });
      }
      if (i === 1) emit({ type: "log", stage: s.id, line: s.downloadBytes ? `Downloading ${s.id}…` : `Running ${s.id}…` });
    }
    if (s.id === "verify") {
      emit({
        type: "verified",
        torch: hardware.profile === "nvidia"
          ? { torchVersion: "2.14.1+cu130", device: "cuda", deviceName: hardware.gpu!.name, cudaVersion: "13.0" }
          : hardware.os === "macos"
            ? { torchVersion: "2.14.1", device: "mps", deviceName: "Apple GPU (Metal)" }
            : { torchVersion: "2.14.1+cpu", device: "cpu", deviceName: hardware.cpuModel },
      });
    }
    emit({ type: "stage-done", stage: s.id, seconds: durations[s.id] / 1000 });
  }
  save({ runtimeReady: true });
  emit({ type: "done" });
}

export const mockBridge: LabBridge = {
  kind: "mock",
  platform: "web",
  getSettings: async () => load(),
  setLanguage: async (language) => save({ language }),
  setTheme: async (theme) => save({ theme }),
  setApiKey: async (key) => {
    if (realBackend) await fetch(`${realBackend}/api/agent/key`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey: key }) });
    save({ hasApiKey: !!key.trim() });
    return !!key.trim();
  },
  defaultInstallDir: async () => defaultDir,
  chooseDirectory: async () => (hardware.os === "windows" ? "D:\\LocalLLMLab" : "/Users/you/LocalLLMLab"),
  checkPath: async (path) => {
    await sleep(300);
    const warnings = /[^\x00-\x7F]/.test(path) ? ["path.nonAscii"] : [];
    return { path, ok: true, freeBytes: 212e9, errors: [], warnings };
  },
  setInstallDir: async (installDir) => save({ installDir, runtimeReady: false }),
  openPath: async () => {},
  probeHardware: async () => {
    await sleep(400);
    return hardware;
  },
  installPlan: async () => plan(),
  startInstall: async () => {
    void simulateInstall();
  },
  cancelInstall: async () => {
    cancelled = true;
  },
  onInstallEvent: (cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  startBackend: async () => {
    await sleep(800);
    return { status: "running", url: realBackend };
  },
  backendState: async () => ({ status: "running", url: realBackend }),
};

/** What the Python backend would report for this machine (used when there is no backend). */
export const mockSystem = {
  kind: hardware.profile === "nvidia" ? "cuda" : hardware.profile === "apple-silicon" ? "mps" : "cpu",
  deviceName: hardware.gpu?.name ?? hardware.cpuModel,
  cpuName: hardware.cpuModel,
  memoryGB: hardware.profile === "nvidia" ? hardware.gpu!.memoryGB : hardware.ramGB,
  ramGB: hardware.ramGB,
  cpuThreads: hardware.cpuThreads,
  torchVersion: "2.14.1",
} as const;
export const mockHardware = hardware;
