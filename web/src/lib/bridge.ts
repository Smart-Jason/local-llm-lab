import type { LabBridge } from "@shared/types";
import { mockBridge } from "./mock";

declare global {
  interface Window {
    lab?: LabBridge;
  }
}

/** Electron provides window.lab; in a plain browser (dev preview, hosted demo) we use a mock. */
export const bridge: LabBridge = window.lab ?? mockBridge;
