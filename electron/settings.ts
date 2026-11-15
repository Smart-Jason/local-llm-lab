import { app, safeStorage } from "electron";
import fs from "node:fs";
import path from "node:path";
import type { Settings } from "../shared/types";

const file = () => path.join(app.getPath("userData"), "settings.json");

const defaults: Settings = { language: null, theme: "system", installDir: null, runtimeReady: false };

type Stored = Settings & { apiKeyEnc?: string };

function readStored(): Stored {
  try {
    return { ...defaults, ...JSON.parse(fs.readFileSync(file(), "utf8")) };
  } catch {
    return { ...defaults };
  }
}

export function loadSettings(): Settings {
  const { apiKeyEnc, ...s } = readStored();
  return { ...s, hasApiKey: !!apiKeyEnc };
}

/** The API key is stored encrypted with the OS keychain (DPAPI on Windows, Keychain on macOS). */
export function saveApiKey(key: string) {
  const s = readStored();
  const trimmed = key.trim();
  if (!trimmed) delete s.apiKeyEnc;
  else s.apiKeyEnc = safeStorage.isEncryptionAvailable() ? "enc:" + safeStorage.encryptString(trimmed).toString("base64") : "raw:" + Buffer.from(trimmed).toString("base64");
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(s, null, 2));
}

export function loadApiKey(): string | null {
  const enc = readStored().apiKeyEnc;
  if (!enc) return null;
  try {
    if (enc.startsWith("enc:")) return safeStorage.decryptString(Buffer.from(enc.slice(4), "base64"));
    return Buffer.from(enc.slice(4), "base64").toString("utf8");
  } catch {
    return null;
  }
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const { hasApiKey: _ignored, ...clean } = patch;
  const next = { ...readStored(), ...clean };
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(next, null, 2));
  return loadSettings();
}
