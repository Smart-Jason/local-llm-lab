export function formatBytes(bytes: number, digits = 1): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(digits)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  if (bytes >= 1e3) return `${Math.round(bytes / 1e3)} KB`;
  return `${bytes} B`;
}

export function formatGB(gb: number): string {
  return gb >= 10 ? gb.toFixed(0) : gb.toFixed(1);
}
