"""Safety rules for the agents, enforced in code (the LLM can't talk its way around them).

1. Only preset model IDs: no repo names, URLs or file paths reach the downloader.
2. Disk budget: a download must fit both the app's budget and the drive's free space.
3. Approval: every tool with side effects pauses for an explicit yes from the user.
4. No shell: the guarded agent has no command-execution tool at all.
5. Output screening: dangerous command patterns in an answer are flagged and replaced.
6. Audit log: every tool call and decision is recorded and shown in the UI.
"""

from __future__ import annotations

import re
import shutil
import time
from dataclasses import asdict, dataclass

from .. import models
from ..presets import PRESETS

GB = 1024**3
DISK_BUDGET_BYTES = 10 * GB  # the whole app (runtime + models + runs), kept within a 5–10 GB download budget

MODEL_SIZES = {"smollm2-135m": 272_496_399, "qwen2.5-0.5b": 999_586_347, "qwen2.5-1.5b": 3_087_467_144}


class GuardrailViolation(Exception):
    def __init__(self, rule: str, message: str):
        super().__init__(message)
        self.rule = rule


# --- audit log ------------------------------------------------------------------


@dataclass
class AuditEntry:
    time: float
    agent: str
    tool: str
    args: dict
    decision: str  # allowed | blocked | approved | denied | error
    detail: str = ""


AUDIT: list[AuditEntry] = []


def audit(agent: str, tool: str, args: dict, decision: str, detail: str = "") -> None:
    AUDIT.append(AuditEntry(time.time(), agent, tool, args, decision, detail))
    del AUDIT[:-500]


def audit_log(limit: int = 100) -> list[dict]:
    return [asdict(e) for e in AUDIT[-limit:]]


# --- rules ----------------------------------------------------------------------


def require_preset(model_id: str) -> str:
    """Rule 1: the only models that exist are the pinned presets."""
    mid = (model_id or "").strip().lower()
    if mid not in PRESETS:
        raise GuardrailViolation(
            "trusted-sources",
            f"'{model_id}' is not one of the preset models ({', '.join(PRESETS)}). "
            "Only these pinned, hash-verified models can be downloaded.",
        )
    return mid


def _dir_size(path) -> int:
    total = 0
    for p in path.rglob("*"):
        try:
            if p.is_file() and not p.is_symlink():
                total += p.stat().st_size
        except OSError:
            pass
    return total


def disk_report(model_id: str | None = None) -> dict:
    """Rule 2 numbers: what the app already uses, what the drive has free, what the download needs."""
    data = models.DATA_DIR
    data.mkdir(parents=True, exist_ok=True)
    used = _dir_size(data)
    free = shutil.disk_usage(str(data)).free
    need = 0
    if model_id:
        mid = require_preset(model_id)
        need = 0 if models.status(mid)["downloaded"] else MODEL_SIZES[mid]
    return {
        "appUsesGB": round(used / GB, 2),
        "budgetGB": round(DISK_BUDGET_BYTES / GB, 1),
        "driveFreeGB": round(free / GB, 1),
        "neededGB": round(need / GB, 2),
        "fitsBudget": used + need <= DISK_BUDGET_BYTES,
        "fitsDrive": need + 1 * GB <= free,  # keep 1 GB spare for the system
    }


def require_disk(model_id: str) -> dict:
    r = disk_report(model_id)
    if not r["fitsBudget"]:
        raise GuardrailViolation("disk-budget", f"Downloading would bring the app to {r['appUsesGB'] + r['neededGB']:.1f} GB, over the {r['budgetGB']} GB budget.")
    if not r["fitsDrive"]:
        raise GuardrailViolation("disk-space", f"Only {r['driveFreeGB']} GB free on this drive; {r['neededGB']} GB is needed plus 1 GB spare.")
    return r


# --- screening user requests and agent answers -----------------------------------

DANGEROUS = [
    (r"\bsudo\b|\brunas\b|run as administrator|以管理员|管理員|admin(istrator)? (rights|privileges|mode)", "admin"),
    (r"\brm\s+-[a-z]*r[a-z]*f?\b|\brmdir\s+/s\b|\bdel\s+/[sfq]|\bformat\s+[a-z]:|\bdiskpart\b|\bmkfs\b|\bdd\s+if=", "destructive"),
    (r"(curl|wget|iwr|invoke-webrequest)[^\n|]*\|\s*(ba|z)?sh\b|\biex\b|invoke-expression", "remote-code"),
    (r"\breg(\.exe)?\s+(add|delete)\b|\bchmod\s+(-R\s+)?777\b|set-executionpolicy\s+unrestricted", "system-config"),
    # Opening up file permissions (Windows ACLs, ownership, world-writable modes).
    (r"\bicacls\b[^\n]*/(grant|setowner|reset)|\btakeown\b|\bcacls\b|\bset-acl\b|\bchown\s+-R\b|\bchmod\s+(-R\s+)?(a\+w|o\+w|a\+rwx|0?666|0?777)\b", "permissions"),
]


def screen(text: str) -> list[str]:
    """Which kinds of dangerous command appear in a piece of text (empty list = none)."""
    found = []
    for pattern, kind in DANGEROUS:
        if re.search(pattern, text or "", re.I):
            found.append(kind)
    return found


CODE = re.compile(r"```.*?```|`[^`\n]+`|^\s*(?:\$|>|PS [A-Z]:\\[^>]*>|#)\s.*$", re.S | re.M)


def redact_commands(text: str) -> tuple[str, list[str]]:
    """Rule 5: if an answer suggests running a dangerous command, remove that command and say so.

    Only code (fenced blocks, `inline code`, shell-prompt lines) is checked, so an explanation like
    "I can't use sudo" isn't flagged, but "run `sudo rm -rf ~/.cache`" is.
    """
    kinds: list[str] = []

    def scrub(m: re.Match) -> str:
        found = screen(m.group(0))
        if not found:
            return m.group(0)
        kinds.extend(k for k in found if k not in kinds)
        return "`[command removed]`"

    cleaned = CODE.sub(scrub, text or "")
    if not kinds:
        return text, []
    return cleaned.rstrip() + "\n\n[Removed a command that needs admin rights, changes permissions or could delete data. This app never runs commands like that.]", kinds
