// The public online demo: the same UI, served by one engine on a shared cloud CPU (built with
// VITE_HOSTED=1). It talks to the engine at its own address, offers only the small models, and
// leaves out what needs a real computer: setup by hand, the command console, opening folders,
// your own API key and the guardrails-off simulation.
import { MODELS } from "@shared/presets";

export const HOSTED = import.meta.env.VITE_HOSTED === "1";
/** The interactive demo on the project website (VITE_DEMO=1): the same UI, with every result simulated. */
export const DEMO = import.meta.env.VITE_DEMO === "1";
/** Either one: a web page, not the desktop app (no window buttons, folders or API key of your own). */
export const WEB = HOSTED || DEMO;

/** Keep in sync with LLL_HOSTED_MODELS in backend/local_llm_lab/hosted.py. */
const HOSTED_MODELS = ["smollm2-135m", "qwen2.5-0.5b"];

export const DESKTOP_DOWNLOAD = "https://github.com/Smart-Jason/local-llm-lab/releases/latest";

// Imported first in main.tsx, so every screen sees the shorter list.
if (HOSTED) for (let i = MODELS.length - 1; i >= 0; i--) if (!HOSTED_MODELS.includes(MODELS[i].id)) MODELS.splice(i, 1);
