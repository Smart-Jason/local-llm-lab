// Whether the user prefers doing steps by hand (typing the commands) or letting the app do them.
// Chosen in Step 0 and remembered, so the Download step opens the same way.
import { useCallback, useEffect, useState } from "react";
import { bridge } from "./bridge";
import { HOSTED } from "./hosted";

export type HandsOnMode = "manual" | "auto";
const KEY = "lll-hands-on";
const listeners = new Set<(m: HandsOnMode) => void>();

export function getHandsOn(): HandsOnMode {
  if (HOSTED) return "auto"; // the online demo has no console to type in
  try {
    return localStorage.getItem(KEY) === "auto" ? "auto" : "manual";
  } catch {
    return "manual";
  }
}

export function setHandsOn(m: HandsOnMode) {
  try {
    localStorage.setItem(KEY, m);
  } catch {
    /* storage unavailable: the choice lasts for this session only */
  }
  listeners.forEach((l) => l(m));
}

export function useHandsOn(): [HandsOnMode, (m: HandsOnMode) => void] {
  const [mode, setMode] = useState(getHandsOn);
  useEffect(() => {
    listeners.add(setMode);
    return () => void listeners.delete(setMode);
  }, []);
  return [mode, useCallback((m: HandsOnMode) => setHandsOn(m), [])];
}

/** The install folder, where the lab console runs. */
export function useInstallDir(): string {
  const [dir, setDir] = useState("");
  useEffect(() => {
    Promise.all([bridge.getSettings(), bridge.defaultInstallDir()]).then(([s, d]) => setDir(s.installDir ?? d));
  }, []);
  return dir;
}

/** Commands are written for the machine the app runs on; the browser preview shows the Windows form. */
export function commandPlatform() {
  return bridge.platform === "web" ? "win32" : bridge.platform;
}
