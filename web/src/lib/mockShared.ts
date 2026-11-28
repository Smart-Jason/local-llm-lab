// State the simulated bridge (mock.ts) and simulated backend (mockBackend.ts) share in the browser preview.
export const mockState = {
  /** Models whose files the preview console "downloaded by hand". */
  handDownloaded: new Set<string>(),
  /** The weights hash the last simulated verification published, so a hand-run hash can match it. */
  lastWeightsHash: "",
};
