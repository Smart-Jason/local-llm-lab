// Starts the Python backend (FastAPI) on a free localhost port and stops it with the app.
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import path from "node:path";
import type { BackendState } from "../shared/types";
import { backendDir, venvPython } from "./paths";
import { loadApiKey } from "./settings";

let child: ChildProcess | null = null;
let state: BackendState = { status: "stopped" };
const logTail: string[] = [];

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const port = (srv.address() as net.AddressInfo).port;
      srv.close(() => resolve(port));
    });
  });
}

async function waitHealthy(url: string, timeoutMs: number): Promise<boolean> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (!child || child.exitCode !== null) return false;
    try {
      const r = await fetch(`${url}/api/health`);
      if (r.ok) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

export function backendState(): BackendState {
  return state;
}

let pending: Promise<BackendState> | null = null;

/** Starts the backend once; a second call while it is starting waits for the same result. */
export function startBackend(installDir: string): Promise<BackendState> {
  if (state.status === "running") return Promise.resolve(state);
  pending ??= launch(installDir).finally(() => {
    pending = null;
  });
  return pending;
}

async function launch(installDir: string): Promise<BackendState> {
  state = { status: "starting" };
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  child = spawn(venvPython(installDir), ["-m", "local_llm_lab", "--port", String(port)], {
    cwd: backendDir(),
    windowsHide: true,
    env: {
      ...process.env,
      PYTHONPATH: backendDir(),
      PYTHONUTF8: "1",
      LLL_DATA_DIR: installDir,
      HF_HOME: path.join(installDir, "models", "hf"),
      HF_HUB_DISABLE_TELEMETRY: "1",
      ...(loadApiKey() ? { DEEPSEEK_API_KEY: loadApiKey()! } : {}),
    },
  });
  const keep = (b: Buffer) => {
    logTail.push(...b.toString("utf8").split(/\r?\n/).filter(Boolean));
    logTail.splice(0, Math.max(0, logTail.length - 200));
  };
  child.stdout?.on("data", keep);
  child.stderr?.on("data", keep);
  child.on("exit", (code) => {
    if (state.status !== "stopped") state = { status: "error", detail: `Backend exited (code ${code}).\n${logTail.slice(-20).join("\n")}` };
    child = null;
  });

  const ok = await waitHealthy(url, 90_000);
  if (ok) {
    state = { status: "running", url };
  } else {
    const detail = logTail.slice(-20).join("\n") || "Backend did not start.";
    stopBackend();
    state = { status: "error", detail };
  }
  return state;
}

export function stopBackend() {
  if (child) {
    state = { status: "stopped" };
    child.kill();
    child = null;
  }
}
