// Assembles the Hugging Face Space for the online demo in release/space:
// the Space's Dockerfile and README, the engine, datasets and skills, and the web UI built in hosted mode.
// Then push that folder to the Space's git repository.
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";

const out = "release/space";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

execSync("npx vite build --outDir ../release/space/web-dist", { stdio: "inherit", env: { ...process.env, VITE_HOSTED: "1" } });

const skip = (src) => !/__pycache__|\.ruff_cache|\.pyc$/.test(src);
cpSync("space/Dockerfile", `${out}/Dockerfile`);
cpSync("space/README.md", `${out}/README.md`);
cpSync("backend", `${out}/backend`, { recursive: true, filter: skip });
cpSync("datasets/presets", `${out}/datasets/presets`, { recursive: true, filter: skip });
cpSync("skills", `${out}/skills`, { recursive: true, filter: skip });
if (!existsSync(`${out}/web-dist/index.html`)) throw new Error("web build missing");
console.log(`Space assembled in ${out}`);
