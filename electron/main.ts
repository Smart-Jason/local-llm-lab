import { app, BrowserWindow, dialog, ipcMain, nativeTheme, shell } from "electron";
import path from "node:path";
import type { HardwareInfo, InstallEvent, Language, ManualStepId, RunEvent, ThemePref } from "../shared/types";
import { backendState, startBackend, stopBackend } from "./backend";
import { probeHardware } from "./hardware";
import { Installer, makePlan } from "./installer";
import { ManualSetup, manualPlan, prepareFolder } from "./manual";
import { checkPath } from "./pathcheck";
import fs from "node:fs";
import { backendDir, defaultInstallDir, isDev, resourcesRoot, uvBinary, venvPython } from "./paths";
import { loadSettings, saveApiKey, saveSettings } from "./settings";

let win: BrowserWindow | null = null;
let hardware: HardwareInfo | null = null;
let installer: Installer | null = null;
let manual: ManualSetup | null = null;

async function getHardware() {
  hardware ??= await probeHardware();
  return hardware;
}

function installDir() {
  return loadSettings().installDir ?? defaultInstallDir();
}

/** Title bar colors must match the UI's chrome color in web/src/index.css (--chrome). */
function chromeColors() {
  const dark = nativeTheme.shouldUseDarkColors;
  return { color: dark ? "#0e0f11" : "#e9ebee", symbolColor: dark ? "#c9ccd2" : "#2b2f36", height: 38 };
}

function createWindow() {
  const mac = process.platform === "darwin";
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: "Local LLM Lab",
    autoHideMenuBar: true,
    // Our own title bar: the UI draws it, the OS keeps its native window buttons.
    titleBarStyle: "hidden",
    ...(mac ? { trafficLightPosition: { x: 14, y: 12 } } : { titleBarOverlay: chromeColors() }),
    backgroundColor: chromeColors().color,
    // Window/taskbar icon in development; packaged builds use the icon baked into the installer.
    ...(isDev ? { icon: path.join(__dirname, "..", "build", process.platform === "win32" ? "icon.ico" : "icon.png") } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  nativeTheme.on("updated", () => {
    if (!mac) win?.setTitleBarOverlay(chromeColors());
  });

  if (process.env.LLL_SMOKE_TEST) {
    // CI / dev check: load the UI hidden, confirm the bridge is wired up, then quit.
    win.webContents.once("did-finish-load", async () => {
      const ok = await win!.webContents.executeJavaScript("Boolean(window.lab && window.lab.kind === 'electron')");
      // Also check the files a packaged build must ship next to the app.
      const root = resourcesRoot();
      const files = {
        uv: uvBinary(),
        backend: path.join(backendDir(), "local_llm_lab", "server.py"),
        datasets: path.join(root, "datasets", "presets", "yoda", "meta.json"),
        skills: path.join(root, "skills", "local-llm-lab", "SKILL.md"),
        examples: path.join(root, "examples", "generate.py"),
      };
      const missing = Object.entries(files).filter(([, f]) => !fs.existsSync(f)).map(([k]) => k);
      console.log(`SMOKE_TEST bridge=${ok} title=${win!.getTitle()} packaged=${!isDev} missing=${missing.join(",") || "none"}`);
      app.exit(ok && missing.length === 0 ? 0 : 1);
    });
    win.webContents.once("did-fail-load", (_e, code, desc) => {
      console.log(`SMOKE_TEST load failed: ${code} ${desc}`);
      app.exit(1);
    });
  } else {
    win.once("ready-to-show", () => win?.show());
  }

  // Links open in the user's browser; the app window never navigates away.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith(process.env.VITE_DEV_SERVER_URL ?? "file://")) e.preventDefault();
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "web", "index.html"));
  }
}

function send(e: InstallEvent) {
  win?.webContents.send("install:event", e);
}

function sendRun(e: RunEvent) {
  win?.webContents.send("manual:event", e);
}

function registerIpc() {
  ipcMain.handle("settings:get", () => {
    const s = loadSettings();
    // The lab folder was deleted (or moved) after setup: go back to setup instead of failing to start the engine.
    // If the whole folder is gone, ask where to install again rather than quietly recreating it.
    if (s.runtimeReady && s.installDir && !fs.existsSync(venvPython(s.installDir))) {
      const patch = fs.existsSync(s.installDir) ? { runtimeReady: false } : { runtimeReady: false, installDir: null };
      saveSettings(patch);
      return { ...s, ...patch };
    }
    return s;
  });
  ipcMain.handle("settings:language", (_e, lang: Language) => void saveSettings({ language: lang }));
  ipcMain.handle("settings:apiKey", async (_e, key: string) => {
    saveApiKey(key);
    // Hand it to the running backend too, so it works without a restart.
    const st = backendState();
    if (st.status === "running") await fetch(`${st.url}/api/agent/key`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey: key }) }).catch(() => {});
    return loadSettings().hasApiKey;
  });
  ipcMain.handle("settings:theme", (_e, theme: ThemePref) => {
    saveSettings({ theme });
    nativeTheme.themeSource = theme; // also recolors the native window buttons via "updated"
  });
  ipcMain.handle("path:default", () => defaultInstallDir());
  ipcMain.handle("path:choose", async (_e, current: string) => {
    const r = await dialog.showOpenDialog(win!, { defaultPath: current, properties: ["openDirectory", "createDirectory"] });
    if (r.canceled || !r.filePaths[0]) return null;
    const picked = r.filePaths[0];
    // Keep everything in one clearly named folder inside whatever the user picked.
    return path.basename(picked).toLowerCase().replace(/[-_ ]/g, "") === "localllmlab" ? picked : path.join(picked, "LocalLLMLab");
  });
  ipcMain.handle("path:check", async (_e, p: string) => checkPath(p, makePlan(p, await getHardware()).totalDiskBytes));
  ipcMain.handle("path:set", (_e, p: string) => void saveSettings({ installDir: p, runtimeReady: false }));
  ipcMain.handle("path:open", (_e, p: string) => shell.openPath(p));
  ipcMain.handle("hardware:probe", async () => {
    hardware = null;
    return getHardware();
  });
  ipcMain.handle("install:plan", async () => makePlan(installDir(), await getHardware()));
  ipcMain.handle("install:start", async () => {
    if (installer) return;
    installer = new Installer(send);
    const ok = await installer.run(installDir(), await getHardware());
    installer = null;
    if (ok) saveSettings({ runtimeReady: true });
  });
  ipcMain.handle("install:cancel", () => installer?.cancel());
  manual = new ManualSetup(sendRun, installDir, getHardware);
  ipcMain.handle("manual:plan", async () => {
    prepareFolder(installDir());
    return manualPlan(installDir(), await getHardware());
  });
  ipcMain.handle("manual:run", (_e, line: string, scope?: string) => manual!.run(String(line ?? ""), scope === "lab" ? "lab" : "setup"));
  ipcMain.handle("manual:stop", () => manual?.stop());
  ipcMain.handle("manual:check", (_e, step: ManualStepId) =>
    ["uv", "python", "venv", "torch", "libs", "verify"].includes(step) ? manual!.check(step) : { ok: false, messageKey: "unknown" },
  );
  ipcMain.handle("manual:finish", async () => {
    // Only mark the runtime ready if the environment really works.
    const ok = await manual!.ready();
    if (ok) saveSettings({ runtimeReady: true });
    return ok;
  });
  ipcMain.handle("backend:start", () => startBackend(installDir()));
  ipcMain.handle("backend:state", () => backendState());
}

// Our own identity on Windows, so the taskbar groups and labels the window as Local LLM Lab
// (with our icon) instead of as the generic electron.exe.
if (process.platform === "win32") app.setAppUserModelId("edu.cmu.local-llm-lab");

// Development only: keep a test run's settings apart from your own, e.g. LLL_USER_DATA=./.lab-test
if (isDev && process.env.LLL_USER_DATA) app.setPath("userData", path.resolve(process.env.LLL_USER_DATA));

app.whenReady().then(() => {
  nativeTheme.themeSource = loadSettings().theme ?? "system";
  registerIpc();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  installer?.cancel();
  manual?.stop();
  stopBackend();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => stopBackend());
