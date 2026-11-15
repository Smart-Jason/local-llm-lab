// Light / dark / follow-the-system theme. The resolved theme is set as <html data-theme="…">.
import { useSyncExternalStore } from "react";
import type { ThemePref } from "@shared/types";
import { bridge } from "./bridge";

const media = window.matchMedia("(prefers-color-scheme: dark)");
let pref: ThemePref = "system";
const listeners = new Set<() => void>();

function resolved(): "light" | "dark" {
  return pref === "system" ? (media.matches ? "dark" : "light") : pref;
}

function apply() {
  document.documentElement.dataset.theme = resolved();
  listeners.forEach((l) => l());
}

media.addEventListener("change", () => pref === "system" && apply());

export function initTheme(p: ThemePref | undefined) {
  pref = p ?? "system";
  apply();
}

export async function setTheme(p: ThemePref) {
  pref = p;
  apply();
  await bridge.setTheme(p);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Current preference and the theme actually shown. */
export function useTheme(): { pref: ThemePref; resolved: "light" | "dark" } {
  const p = useSyncExternalStore(subscribe, () => pref);
  const r = useSyncExternalStore(subscribe, resolved);
  return { pref: p, resolved: r };
}

apply();
