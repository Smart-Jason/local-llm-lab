// The Local LLM Lab mark: a laptop with a stack of model layers on its screen and a spark above it
// ("an AI model, running on your own machine, lighting up"). One source for the in-app logo,
// the app icons and the favicon. Two palettes: dark (graphite tile) and light (cream tile).
// "compact" drops the spark and enlarges the laptop so it still reads at 16–24 px.

export type LogoTheme = "dark" | "light";

const PALETTE = {
  dark: { tile: "#0F181B", frame: "#FCF2E3", layerTop: "#B4F5D5", layerMid: "#2BD9AC", layerBottom: "#0C9C79", spark: "#35EFC1" },
  light: { tile: "#FCF1E4", frame: "#33434A", layerTop: "#AEF4D2", layerMid: "#29D8AD", layerBottom: "#06A982", spark: "#08A57D" },
} as const;

function rhombus(cx: number, cy: number, w: number, h: number, color: string) {
  return `<path d="M${cx - w} ${cy}L${cx} ${cy - h}L${cx + w} ${cy}L${cx} ${cy + h}Z" fill="${color}" stroke="${color}" stroke-width="2.2" stroke-linejoin="round"/>`;
}

export function logoSvg({ theme = "dark", compact = false, size }: { theme?: LogoTheme; compact?: boolean; size?: number } = {}): string {
  const p = PALETTE[theme];
  const stroke = compact ? 3.4 : 2.7;
  const laptop = [
    // screen: slightly wider at the bottom, like a laptop seen from the front
    `<path d="M15.2 19.5H48.8Q51.4 19.5 51.6 22.1L53 46H11L12.4 22.1Q12.6 19.5 15.2 19.5Z" fill="none" stroke="${p.frame}" stroke-width="${stroke}" stroke-linejoin="round"/>`,
    // model layers, bottom first
    rhombus(32, 38.7, 12.6, 5.3, p.layerBottom),
    rhombus(32, 33.7, 12.6, 5.3, p.layerMid),
    rhombus(32, 28.6, 12.6, 5.3, p.layerTop),
    // base with the trackpad notch
    `<path d="M7.4 46.2H56.6Q57.6 46.2 57.2 47.4Q55.8 51.4 51.6 51.4H12.4Q8.2 51.4 6.8 47.4Q6.4 46.2 7.4 46.2Z" fill="${p.frame}"/>`,
    `<rect x="27" y="47.4" width="10" height="1.9" rx="0.95" fill="${p.tile}"/>`,
  ].join("");
  const spark = compact
    ? ""
    : `<g stroke="${p.spark}" stroke-width="2.5" stroke-linecap="round"><path d="M32 7.6V13"/><path d="M24.2 10.6L27.2 14.4"/><path d="M39.8 10.6L36.8 14.4"/></g>`;
  const body = compact ? `<g transform="translate(32 32) scale(1.12) translate(-32 -35.4)">${laptop}</g>` : laptop;
  const dims = size ? ` width="${size}" height="${size}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"${dims}><rect width="64" height="64" rx="14.5" fill="${p.tile}"/>${spark}${body}</svg>`;
}
