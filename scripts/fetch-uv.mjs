// Downloads the pinned `uv` binary for this platform into resources/bin/<platform>-<arch>/
// and checks it against the SHA-256 published with the release.
// uv (https://github.com/astral-sh/uv) installs Python and PyTorch on the user's first launch.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync, rmSync, readdirSync, copyFileSync, chmodSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

const UV_VERSION = "0.13.8";

const TARGETS = {
  "win32-x64": "uv-x86_64-pc-windows-msvc.zip",
  "win32-arm64": "uv-aarch64-pc-windows-msvc.zip",
  "darwin-arm64": "uv-aarch64-apple-darwin.tar.gz",
  "darwin-x64": "uv-x86_64-apple-darwin.tar.gz",
  "linux-x64": "uv-x86_64-unknown-linux-gnu.tar.gz",
  "linux-arm64": "uv-aarch64-unknown-linux-gnu.tar.gz",
};

const key = process.argv[2] ?? `${process.platform}-${process.arch}`;
const asset = TARGETS[key];
if (!asset) throw new Error(`No uv build for ${key}`);

const outDir = join("resources", "bin", key);
const exe = key.startsWith("win32") ? "uv.exe" : "uv";
if (existsSync(join(outDir, exe))) {
  console.log(`uv already present in ${outDir}`);
  process.exit(0);
}

const base = `https://github.com/astral-sh/uv/releases/download/${UV_VERSION}/${asset}`;
console.log(`Downloading ${base}`);
const [archive, shaText] = await Promise.all([
  fetch(base).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }),
  fetch(`${base}.sha256`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); }),
]);
const expected = shaText.trim().split(/\s+/)[0].toLowerCase();
const actual = createHash("sha256").update(Buffer.from(archive)).digest("hex");
if (expected !== actual) throw new Error(`SHA-256 mismatch: expected ${expected}, got ${actual}`);
console.log(`SHA-256 verified (${actual.slice(0, 16)}…)`);

const work = join(tmpdir(), `uv-${Date.now()}`);
mkdirSync(work, { recursive: true });
const archivePath = join(work, asset);
writeFileSync(archivePath, Buffer.from(archive));
// bsdtar ships with Windows 10+ and macOS and reads both .zip and .tar.gz. On Windows, call the
// system copy explicitly: a GNU tar from Git Bash on PATH treats "C:" as a remote host.
const tar = process.platform === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
execFileSync(tar, ["-xf", archivePath, "-C", work]);

mkdirSync(outDir, { recursive: true });
const findBinaries = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? findBinaries(join(dir, e.name)) : /^uvx?(\.exe)?$/.test(e.name) ? [join(dir, e.name)] : []
  );
for (const file of findBinaries(work)) {
  const target = join(outDir, file.split(/[\\/]/).pop());
  copyFileSync(file, target); // copy, not rename: temp dir may be on another drive
  if (!key.startsWith("win32")) chmodSync(target, 0o755);
}
rmSync(work, { recursive: true, force: true });
console.log(`uv ${UV_VERSION} installed to ${outDir}`);
