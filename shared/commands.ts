// The commands the lab shows for doing a step by hand. The UI displays them and the Electron
// guard accepts them, so both sides build them from this one place.
import { MODELS, type ModelId } from "./presets";

export type Platform = "win32" | "darwin" | "linux" | "web";

/** File types each preset needs: weights, configs and tokenizer files. Other formats in the repo are skipped. */
export const MODEL_FILE_PATTERNS = ["*.json", "*.safetensors", "*.txt"];

const sep = (p: Platform) => (p === "win32" ? "\\" : "/");

/** Where a model lives, relative to the install folder. */
export function modelFolder(id: ModelId, p: Platform) {
  return `models${sep(p)}${id}`;
}

export function downloadCommand(id: ModelId, p: Platform) {
  const m = MODELS.find((x) => x.id === id)!;
  const include = MODEL_FILE_PATTERNS.map((x) => `--include "${x}"`).join(" ");
  return `hf download ${m.repo} --revision ${m.revision} ${include} --local-dir ${modelFolder(id, p)}`;
}

/** The operating system's own tool for a file's SHA-256. */
export function hashCommand(id: ModelId, file: string, p: Platform) {
  const f = `${modelFolder(id, p)}${sep(p)}${file.replace(/[\\/]/g, sep(p))}`;
  if (p === "win32") return `certutil -hashfile ${f} SHA256`;
  if (p === "darwin") return `shasum -a 256 ${f}`;
  return `sha256sum ${f}`;
}

/** Characters the console refuses (they would chain or redirect commands), removed from free text. */
function safeText(s: string) {
  return s.replace(/[;&|<>`$"]/g, "").replace(/\s+/g, " ").trim();
}

export function generateCommand(id: ModelId, prompt: string, p: Platform, temperature = 0.7, maxNewTokens = 60) {
  return `python examples${sep(p)}generate.py --model ${modelFolder(id, p)} --prompt "${safeText(prompt) || "Hello"}" --temperature ${temperature} --max-new-tokens ${maxNewTokens}`;
}

export function trainCommand(id: ModelId, dataset: string, p: Platform, o: { steps: number; lr: number; rank: number; batch: number }) {
  return `python examples${sep(p)}train_lora.py --model ${modelFolder(id, p)} --dataset ${dataset} --steps ${o.steps} --lr ${o.lr} --rank ${o.rank} --batch-size ${o.batch}`;
}
