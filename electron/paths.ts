import { app } from "electron";
import path from "node:path";
import os from "node:os";

export const isDev = !app.isPackaged;

/** Repo root in development, Electron's resources folder when packaged. */
export function resourcesRoot(): string {
  return isDev ? path.join(__dirname, "..") : process.resourcesPath;
}

export function uvBinary(): string {
  const exe = process.platform === "win32" ? "uv.exe" : "uv";
  return isDev
    ? path.join(resourcesRoot(), "resources", "bin", `${process.platform}-${process.arch}`, exe)
    : path.join(resourcesRoot(), "bin", exe);
}

export function backendDir(): string {
  return path.join(resourcesRoot(), "backend");
}

/** Large files (Python, PyTorch, models) go here by default: per-user, no admin rights needed. */
export function defaultInstallDir(): string {
  if (process.platform === "win32") {
    const base = process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local");
    return path.join(base, "LocalLLMLab");
  }
  if (process.platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support", "LocalLLMLab");
  }
  return path.join(process.env.XDG_DATA_HOME ?? path.join(os.homedir(), ".local", "share"), "local-llm-lab");
}

export function runtimeDir(installDir: string) {
  return path.join(installDir, "runtime");
}

export function venvPython(installDir: string): string {
  const venv = path.join(runtimeDir(installDir), ".venv");
  return process.platform === "win32" ? path.join(venv, "Scripts", "python.exe") : path.join(venv, "bin", "python");
}
