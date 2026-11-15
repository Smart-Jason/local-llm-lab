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
  startBackend(): Promise<BackendState>;
  backendState(): Promise<BackendState>;
  openPath(path: string): Promise<void>;
}
