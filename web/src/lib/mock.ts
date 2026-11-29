// A fake bridge so the UI runs in a normal browser: for UI development and the hosted demo.
// Add ?hw=cpu, ?hw=cpu-small, ?hw=mac or ?hw=intel-mac to the URL to try other machines.
// Add ?backend=http://127.0.0.1:8766 to drive a real Python backend from the browser (development).
import type { GuardResult, HardwareInfo, InstallEvent, InstallPlan, InstallStageId, LabBridge, ManualPlan, ManualStepId, RunEvent, Settings, StepCheck } from "@shared/types";
import { MODELS } from "@shared/presets";
import { mockState } from "./mockShared";
import { DEMO, HOSTED } from "./hosted";

const params = new URLSearchParams(location.search);
// The website demo shows a generic example laptop, not anyone's real machine.
const hwKind = params.get("hw") ?? (DEMO ? "demo" : "nvidia");
// The online demo talks to the engine that served the page.
const realBackend = HOSTED ? location.origin : /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(params.get("backend") ?? "") ? params.get("backend")! : "";

const MACHINES: Record<string, HardwareInfo> = {
  nvidia: {
    os: "windows", osVersion: "10.0.26200", arch: "x64", cpuModel: "Intel(R) Core(TM) Ultra 9 275HX", cpuThreads: 24, ramGB: 31.5,
    gpu: { vendor: "nvidia", name: "NVIDIA GeForce RTX 5070 Ti Laptop GPU", memoryGB: 11.9, driverVersion: "616.56", computeCapability: "12.0" },
    profile: "nvidia",
  },
  demo: {
    os: "windows", osVersion: "10.0.26100", arch: "x64", cpuModel: "Intel(R) Core(TM) i7-13700H", cpuThreads: 20, ramGB: 31.7,
    gpu: { vendor: "nvidia", name: "NVIDIA GeForce RTX 4070 Laptop GPU", memoryGB: 8, driverVersion: "576.02", computeCapability: "8.9" },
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
// Website demo, "Try the setup": start from the first screen of onboarding.
if (DEMO && params.get("start") === "setup") {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ language: null, installDir: null, runtimeReady: false }));
    localStorage.removeItem("lll-hands-on");
    history.replaceState(null, "", location.pathname);
  } catch {
    /* storage unavailable: the demo opens in the lab */
  }
}
function browserLanguage(): Settings["language"] {
  const l = (navigator.language || "en").toLowerCase();
  return l.startsWith("zh") ? (/tw|hk|mo|hant/.test(l) ? "zh-TW" : "zh-CN") : "en";
}
function load(): Settings {
  // The online demo has nothing to set up: it opens straight into the lab.
  // The website's demo opens in the lab too, unless the visitor chose to try the setup (?start=setup).
  const base: Settings = HOSTED
    ? { language: browserLanguage(), theme: "system", installDir: "online", runtimeReady: true }
    : DEMO
      ? { language: browserLanguage(), theme: "system", installDir: defaultDir, runtimeReady: true }
      : { language: null, theme: "system", installDir: null, runtimeReady: false };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}"), ...(HOSTED ? { installDir: "online", runtimeReady: true } : {}) };
  } catch {
    return base;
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
    { id: "python" as const, downloadBytes: 0.03e9, command: `uv python install 3.12 --no-bin${hardware.os === "windows" ? " --no-registry" : ""}` },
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

/* Step-by-step setup in the browser: commands "run" with canned output, and each step's check
   passes once the expected command (or anything starting with the same words) has been run. */
const runListeners = new Set<(e: RunEvent) => void>();
const runEmit = (e: RunEvent) => runListeners.forEach((l) => l(e));
/** Exported so a test can undo steps, as if the folder had been deleted. */
export const doneSteps = new Set<ManualStepId>();

function manualPlanMock(): ManualPlan {
  const p = plan();
  const win = hardware.os === "windows";
  const torch = p.stages.find((s) => s.id === "torch")!;
  const torchCmd = `uv pip install --python .venv torch==2.14.1${p.torchBuild === "pypi" ? "" : ` --index-url https://download.pytorch.org/whl/${p.torchBuild}`}`;
  return {
    cwd: `${load().installDir ?? defaultDir}${win ? "\\" : "/"}runtime`,
    shell: win ? "powershell" : "sh",
    torchBuild: p.torchBuild,
    steps: [
      { id: "uv", command: win ? 'powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/0.13.8/install.ps1 | iex"' : "curl -LsSf https://astral.sh/uv/0.13.8/install.sh | sh", downloadBytes: 0.02e9 },
      { id: "python", command: `uv python install 3.12 --no-bin${hardware.os === "windows" ? " --no-registry" : ""}`, downloadBytes: 0.03e9 },
      { id: "venv", command: "uv venv .venv --python 3.12", downloadBytes: 0 },
      { id: "torch", command: torchCmd, downloadBytes: torch.downloadBytes },
      { id: "libs", command: "uv pip install --python .venv -r requirements.txt", downloadBytes: 0.15e9 },
      { id: "verify", command: `${win ? ".venv\\Scripts\\python" : ".venv/bin/python"} verify_torch.py`, downloadBytes: 0 },
    ],
  };
}

const CANNED: Record<ManualStepId, string[]> = {
  uv: ["Downloading uv 0.13.8 (x86_64-pc-windows-msvc)", "Installing to C:\\Users\\you\\.local\\bin", "  uv.exe", "  uvx.exe", "everything's installed!"],
  python: ["Installed Python 3.12.11 in 2.31s", " + cpython-3.12.11-windows-x86_64-none"],
  venv: ["Using CPython 3.12.11", "Creating virtual environment at: .venv", "Activate with: .venv\\Scripts\\activate"],
  torch: ["Resolved 13 packages in 1.20s", "Downloading torch (1.9GiB)", " Downloaded torch", "Prepared 13 packages in 48.1s", "Installed 13 packages in 6.02s", " + torch==2.14.1+cu130"],
  libs: ["Resolved 92 packages in 2.04s", "Prepared 79 packages in 9.85s", "Installed 92 packages in 1.71s", " + fastapi==0.162.7", " + peft==0.21.3", " + transformers==5.23.0", " + ..."],
  verify: ["PyTorch 2.14.1+cu130", "Device: cuda (NVIDIA GeForce RTX 5070 Ti Laptop GPU)", "Test calculation (64 x 64 matrix multiply): OK"],
};
let mockRunning = false;

/** The lab console in the preview: canned output for the four kinds of command it accepts. */
function mockLab(text: string): GuardResult {
  if (!text) return { ok: false, reasonKey: "empty" };
  if (mockRunning) return { ok: false, reasonKey: "busy" };
  if (/[;&|<>`]/.test(text)) return { ok: false, reasonKey: "operators" };
  let out: string[];
  const dl = text.match(/^hf download (\S+)/);
  if (dl) {
    const m = MODELS.find((x) => x.repo.toLowerCase() === dl[1].toLowerCase());
    if (!m) return { ok: false, reasonKey: "notPreset", detail: dl[1] };
    if (!text.includes(`--revision ${m.revision}`)) return { ok: false, reasonKey: text.includes("--revision") ? "wrongRevision" : "needsRevision", detail: "" };
    if (!text.includes("--local-dir")) return { ok: false, reasonKey: "needsLocalDir" };
    mockState.handDownloaded.add(m.id);
    out = ["Fetching 7 files:   0%|          | 0/7", "Fetching 7 files:  57%|█████▋    | 4/7", "Fetching 7 files: 100%|██████████| 7/7", `models\\${m.id}`];
  } else if (/^(certutil -hashfile|shasum -a 256|sha256sum) /.test(text)) {
    out = [`SHA256 hash of ${text.split(" ").slice(-2, -1)[0]}:`, mockState.lastWeightsHash || "0".repeat(64), "CertUtil: -hashfile command completed successfully."];
  } else if (/^python examples[\\/]generate\.py /.test(text)) {
    out = ["Device: cuda", "Prompt: 31 tokens", "", "A GPU is a processor built to do many small calculations at once …", "", "60 tokens in 1.1 s (54 tokens/s)"];
  } else if (/^python examples[\\/]train_lora\.py /.test(text)) {
    out = ["Device: cuda | trainable parameters: 921,600 of 135,436,608 (0.68%)", "Test loss before training: 2.389 (perplexity 10.9)", "step    1/30  loss 2.412  (1 s)", "step   10/30  loss 1.508  (3 s)", "step   20/30  loss 1.104  (5 s)", "step   30/30  loss 0.951  (8 s)", "Test loss after training:  0.934 (perplexity 2.5)", "Adapter saved to runs\\manual-yoda"];
  } else {
    return { ok: false, reasonKey: "labNotAllowed", detail: text.split(/\s+/)[0] };
  }
  mockRunning = true;
  void (async () => {
    const t0 = Date.now();
    for (const l of out) {
      await sleep(450);
      runEmit({ type: "output", line: l, replace: /\|\s*\d+\/\d+$/.test(l) });
    }
    mockRunning = false;
    runEmit({ type: "exit", code: 0, seconds: Math.round((Date.now() - t0) / 100) / 10 });
  })();
  return { ok: true };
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
  manualPlan: async () => manualPlanMock(),
  runCommand: async (line, scope) => {
    const text = line.trim();
    if (scope === "lab") return mockLab(text);
    if (!text) return { ok: false, reasonKey: "empty" };
    if (mockRunning) return { ok: false, reasonKey: "busy" };
    if (/(^|\s)sudo(\s|$)/.test(text)) return { ok: false, reasonKey: "admin" };
    const steps = manualPlanMock().steps;
    const step = steps.find((s) => text.replace(/\s+/g, " ") === s.command) ?? steps.find((s) => text.startsWith(s.command.split(" ").slice(0, 3).join(" ")));
    if (!step) return { ok: false, reasonKey: "notAllowed", detail: text.split(/\s+/)[0] };
    if (step.id !== "uv" && !doneSteps.has("uv")) return { ok: false, reasonKey: "uvMissing" };
    mockRunning = true;
    // Like the real commands: a step fails when what it builds on is missing (for example, the folder was deleted).
    const needs: Partial<Record<ManualStepId, ManualStepId>> = { venv: "python", torch: "venv", libs: "venv", verify: "venv" };
    const missing = needs[step.id] && !doneSteps.has(needs[step.id]!) ? needs[step.id] : null;
    if (missing) {
      void (async () => {
        await sleep(400);
        runEmit({ type: "output", line: missing === "python" ? "error: No interpreter found for Python 3.12 in managed installations" : "error: No virtual environment found for executable name `.venv`; run `uv venv` to create an environment, or pass `--system` to install into a non-virtual environment" });
        mockRunning = false;
        runEmit({ type: "exit", code: 2, seconds: 0.4 });
      })();
      return { ok: true };
    }
    void (async () => {
      const t0 = Date.now();
      for (const l of CANNED[step.id]) {
        await sleep(step.id === "torch" ? 700 : 350);
        runEmit({ type: "output", line: l });
      }
      doneSteps.add(step.id);
      mockRunning = false;
      runEmit({ type: "exit", code: 0, seconds: Math.round((Date.now() - t0) / 100) / 10 });
    })();
    return { ok: true };
  },
  stopCommand: async () => {},
  onRunEvent: (cb) => {
    runListeners.add(cb);
    return () => runListeners.delete(cb);
  },
  checkStep: async (step) => {
    await sleep(500);
    if (!doneSteps.has(step)) {
      const key: Record<ManualStepId, string> = { uv: "uvMissing", python: "pythonMissing", venv: "venvMissing", torch: "torchMissing", libs: "libsMissing", verify: "torchMissing" };
      return { ok: false, messageKey: key[step], vars: { version: "3.12", names: "transformers, peft" } };
    }
    const torch = { torchVersion: "2.14.1+cu130", device: "cuda" as const, deviceName: hardware.gpu?.name ?? "GPU" };
    const ok: Record<ManualStepId, StepCheck> = {
      uv: { ok: true, messageKey: "uvOk", vars: { version: "0.13.8", path: "C:\\Users\\you\\.local\\bin\\uv.exe" } },
      python: { ok: true, messageKey: "pythonOk", vars: { version: "3.12", path: "C:\\Users\\you\\AppData\\Local\\LocalLLMLab\\runtime\\python\\cpython-3.12.11-windows-x86_64-none\\python.exe" } },
      venv: { ok: true, messageKey: "venvOk", vars: { version: "3.12.11" } },
      torch: { ok: true, messageKey: "torchOk", vars: { version: torch.torchVersion, device: torch.deviceName }, torch },
      libs: { ok: true, messageKey: "libsOk", vars: { transformers: "5.23.0", peft: "0.21.3" } },
      verify: { ok: true, messageKey: "torchOk", vars: { version: torch.torchVersion, device: torch.deviceName }, torch },
    };
    return ok[step];
  },
  finishManual: async () => {
    save({ runtimeReady: true });
    return true;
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
