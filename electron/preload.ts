// Exposes a small, typed API to the UI as window.lab. The UI gets no direct Node or file access.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type { InstallEvent, LabBridge } from "../shared/types";

const api: LabBridge = {
  kind: "electron",
  platform: process.platform as "win32" | "darwin" | "linux",
  getSettings: () => ipcRenderer.invoke("settings:get"),
  setLanguage: (lang) => ipcRenderer.invoke("settings:language", lang),
  setTheme: (theme) => ipcRenderer.invoke("settings:theme", theme),
  setApiKey: (key) => ipcRenderer.invoke("settings:apiKey", key),
  defaultInstallDir: () => ipcRenderer.invoke("path:default"),
  chooseDirectory: (current) => ipcRenderer.invoke("path:choose", current),
  checkPath: (p) => ipcRenderer.invoke("path:check", p),
  setInstallDir: (p) => ipcRenderer.invoke("path:set", p),
  openPath: (p) => ipcRenderer.invoke("path:open", p),
  probeHardware: () => ipcRenderer.invoke("hardware:probe"),
  installPlan: () => ipcRenderer.invoke("install:plan"),
  startInstall: () => ipcRenderer.invoke("install:start"),
  cancelInstall: () => ipcRenderer.invoke("install:cancel"),
  onInstallEvent: (cb) => {
    const listener = (_e: IpcRendererEvent, ev: InstallEvent) => cb(ev);
    ipcRenderer.on("install:event", listener);
    return () => ipcRenderer.removeListener("install:event", listener);
  },
  startBackend: () => ipcRenderer.invoke("backend:start"),
  backendState: () => ipcRenderer.invoke("backend:state"),
};

contextBridge.exposeInMainWorld("lab", api);
