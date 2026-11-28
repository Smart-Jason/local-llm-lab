// When an example script in the lab console needs the memory, the engine unloads its model
// (see electron/manual.ts). Pages that show the loaded model listen for this to catch up.
import { useEffect, useState } from "react";

const EVENT = "lab:engine-released";

export function announceRelease(modelId: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: modelId }));
}

/** True once the engine unloaded the model for a script; reset() after the user loads it again. */
export function useEngineReleased(onRelease?: (modelId: string) => void): [boolean, () => void] {
  const [released, setReleased] = useState(false);
  useEffect(() => {
    const h = (e: Event) => {
      setReleased(true);
      onRelease?.((e as CustomEvent<string>).detail);
    };
    window.addEventListener(EVENT, h);
    return () => window.removeEventListener(EVENT, h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [released, () => setReleased(false)];
}
