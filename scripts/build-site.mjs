// Builds the project website for GitHub Pages in release/site:
// the landing page (site/), its images (assets/), and the interactive demo (the app's UI with
// simulated results, built with VITE_DEMO=1) under demo/.
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";

const out = "release/site";
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/assets/screenshots`, { recursive: true });

cpSync("site", out, { recursive: true });
for (const f of ["architecture.png", "architecture-dark.png"]) cpSync(`assets/${f}`, `${out}/assets/${f}`);
for (const f of ["inference-lab.png", "setup.png", "training.png"]) cpSync(`assets/screenshots/${f}`, `${out}/assets/screenshots/${f}`);

execSync("npx vite build --outDir ../release/site/demo", { stdio: "inherit", env: { ...process.env, VITE_DEMO: "1" } });
if (!existsSync(`${out}/demo/index.html`)) throw new Error("demo build missing");
console.log(`Site built in ${out}`);
