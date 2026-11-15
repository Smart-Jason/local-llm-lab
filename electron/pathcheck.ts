// Checks that a folder is safe to install into: writable without admin rights,
// not a system folder, not synced to the cloud, and big enough.
import fs from "node:fs";
import path from "node:path";
import type { PathCheck } from "../shared/types";

const SYSTEM_DIRS =
  process.platform === "win32"
    ? [process.env.SystemRoot ?? "C:\\Windows", process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.ProgramData]
    : process.platform === "darwin"
      ? ["/System", "/Applications", "/Library", "/usr", "/bin", "/sbin", "/private"]
      : ["/usr", "/bin", "/sbin", "/etc", "/opt", "/var", "/boot", "/lib", "/root"];

function isInside(child: string, parent: string) {
  const rel = path.relative(parent.toLowerCase(), child.toLowerCase());
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function nearestExisting(p: string): string {
  let cur = p;
  while (!fs.existsSync(cur)) {
    const up = path.dirname(cur);
    if (up === cur) break;
    cur = up;
  }
  return cur;
}

export async function checkPath(raw: string, neededBytes: number): Promise<PathCheck> {
  const p = path.resolve(raw);
  const errors: string[] = [];
  const warnings: string[] = [];

  if (SYSTEM_DIRS.some((d) => d && isInside(p, d))) errors.push("path.needsAdmin");
  if (/[^\x00-\x7F]/.test(p)) warnings.push("path.nonAscii");
  if (/onedrive|icloud|dropbox|google drive/i.test(p)) warnings.push("path.cloudSync");

  let freeBytes = 0;
  try {
    const st = await fs.promises.statfs(nearestExisting(p));
    freeBytes = st.bavail * st.bsize;
    if (freeBytes < neededBytes) errors.push("path.noSpace");
  } catch {
    errors.push("path.notWritable");
  }

  if (!errors.includes("path.needsAdmin")) {
    try {
      fs.mkdirSync(p, { recursive: true });
      const probe = path.join(p, `.write-test-${process.pid}`);
      fs.writeFileSync(probe, "ok");
      fs.rmSync(probe);
    } catch {
      errors.push("path.notWritable");
    }
  }

  return { path: p, ok: errors.length === 0, freeBytes, errors, warnings };
}
