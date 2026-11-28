// Types shared by the Electron main process and the React UI.

export type Language = "en" | "zh-CN" | "zh-TW";

export type ThemePref = "system" | "light" | "dark";

/** Which hardware family the app is targeting. Drives the PyTorch build and the explanations. */
export type HardwareProfile = "nvidia" | "apple-silicon" | "cpu" | "unsupported";

export interface GpuInfo {
  vendor: "nvidia" | "apple";
  name: string;
  /** Dedicated VRAM in GB. For Apple Silicon this is the shared (unified) memory. */
  memoryGB: number;
  driverVersion?: string;
  /** CUDA compute capability, e.g. "12.0" for RTX 50-series. */
  computeCapability?: string;
}

export interface HardwareInfo {
  os: "windows" | "macos" | "linux";
  osVersion: string;
  arch: string;
  cpuModel: string;
  cpuThreads: number;
  ramGB: number;
  gpu: GpuInfo | null;
  profile: HardwareProfile;
  /** Set when profile is "unsupported" or a GPU can't be used, as a key into the locale files. */
  noteKey?: string;
}

export type TorchBuild = "cu130" | "cu126" | "cpu" | "pypi";

export type InstallStageId = "python" | "venv" | "torch" | "libs" | "verify";

export interface InstallStage {
  id: InstallStageId;
  /** Approximate download size in bytes (0 when nothing is downloaded). */
  downloadBytes: number;
  /** The exact command we run, shown to the user for transparency. */
  command: string;
}

export interface InstallPlan {
  profile: HardwareProfile;
  torchBuild: TorchBuild;
  torchVersion: string;
  pythonVersion: string;
  stages: InstallStage[];
  totalDownloadBytes: number;
  /** Approximate space used on disk after install. */
  totalDiskBytes: number;
}

export interface PathCheck {
  path: string;
  ok: boolean;
  freeBytes: number;
  /** Locale keys for problems (blocking) and warnings (non-blocking). */
  errors: string[];
  warnings: string[];
}

export type InstallEvent =
  | { type: "stage-start"; stage: InstallStageId; command: string }
  | { type: "progress"; stage: InstallStageId; bytes: number; totalBytes: number; bytesPerSec: number }
  | { type: "log"; stage: InstallStageId; line: string }
  | { type: "stage-done"; stage: InstallStageId; seconds: number }
  | { type: "verified"; torch: TorchCheck }
  | { type: "error"; stage: InstallStageId; messageKey: string; detail: string }
  | { type: "done" };

/** Step-by-step setup: the user types each command; the app explains, guards and checks it. */
export type ManualStepId = "uv" | InstallStageId;

export interface ManualStep {
  id: ManualStepId;
  /** The command for this machine, written relative to the plan's working folder. */
  command: string;
  downloadBytes: number;
}

export interface ManualPlan {
  /** Folder the commands run in (the runtime folder inside the install location). */
  cwd: string;
  /** What the commands are written for: PowerShell on Windows, a POSIX shell elsewhere. */
  shell: "powershell" | "sh";
  steps: ManualStep[];
  torchBuild: TorchBuild;
}

/** Why a typed command was not run. `reasonKey` is a key under install.guard in the locale files. */
export type GuardResult = { ok: true } | { ok: false; reasonKey: string; detail?: string };

/** Where a typed command runs: Step 0's runtime folder, or the install folder with the lab's environment active. */
export type RunScope = "setup" | "lab";

export type RunEvent =
  | { type: "output"; line: string; /** a progress line that redraws the previous one */ replace?: boolean }
  | { type: "exit"; code: number | null; seconds: number }
  /** Before an example script loads its own copy of the model: whether the engine's copy stays. */
  | { type: "memory"; action: "kept" | "freed"; model: string; device: string; needBytes: number; freeBytes: number; freedBytes?: number };

/** Result of the app's own check after a step: what is now true on this computer. */
export interface StepCheck {
  ok: boolean;
  /** Key under install.check in the locale files. */
  messageKey: string;
  vars?: Record<string, string>;
  /** A non-blocking caveat, also a key under install.check. */
  warningKey?: string;
  torch?: TorchCheck;
}

export interface TorchCheck {
  torchVersion: string;
  device: "cuda" | "mps" | "cpu";
  deviceName: string;
  cudaVersion?: string | null;
}

export interface Settings {
  language: Language | null;
  theme: ThemePref;
  installDir: string | null;
  runtimeReady: boolean;
  /** Whether a DeepSeek API key is saved (the key itself never goes to the UI). */
  hasApiKey?: boolean;
}

export type BackendState =
  | { status: "stopped" }
  | { status: "starting" }
  | { status: "running"; url: string }
  | { status: "error"; detail: string };

/** API the Electron preload script exposes as window.lab. The browser build uses a mock. */
export interface LabBridge {
  kind: "electron" | "mock";
  /** Where the window buttons are: macOS draws them on the left, Windows and Linux on the right. */
  platform: "win32" | "darwin" | "linux" | "web";
  getSettings(): Promise<Settings>;
  setLanguage(lang: Language): Promise<void>;
  setTheme(theme: ThemePref): Promise<void>;
  /** Save (or clear, with "") the agents' API key, encrypted on this computer. Returns whether one is set. */
  setApiKey(key: string): Promise<boolean>;
  defaultInstallDir(): Promise<string>;
  chooseDirectory(current: string): Promise<string | null>;
  checkPath(path: string): Promise<PathCheck>;
  setInstallDir(path: string): Promise<void>;
  probeHardware(): Promise<HardwareInfo>;
  installPlan(): Promise<InstallPlan>;
  startInstall(): Promise<void>;
  cancelInstall(): Promise<void>;
  onInstallEvent(cb: (e: InstallEvent) => void): () => void;
  /** Step-by-step setup. */
  manualPlan(): Promise<ManualPlan>;
  /** Checks a typed command and, if it is allowed, starts it. Output arrives through onRunEvent. */
  runCommand(command: string, scope?: RunScope): Promise<GuardResult>;
  stopCommand(): Promise<void>;
  onRunEvent(cb: (e: RunEvent) => void): () => void;
  checkStep(step: ManualStepId): Promise<StepCheck>;
  /** Re-checks the environment and, if it works, marks the runtime as ready. */
  finishManual(): Promise<boolean>;
  startBackend(): Promise<BackendState>;
  backendState(): Promise<BackendState>;
  openPath(path: string): Promise<void>;
}
