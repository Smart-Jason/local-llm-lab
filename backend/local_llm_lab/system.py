"""What PyTorch can see on this machine. Used to recommend a model preset."""

from __future__ import annotations

import os
import platform
import threading

import psutil

GB = 1024**3

_info: dict | None = None
_lock = threading.Lock()


def cpu_name() -> str:
    """Marketing name of the CPU, e.g. "Intel(R) Core(TM) Ultra 9 275HX"."""
    try:
        system = platform.system()
        if system == "Windows":
            import winreg

            key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0")
            return str(winreg.QueryValueEx(key, "ProcessorNameString")[0]).strip()
        if system == "Darwin":
            import subprocess

            return subprocess.run(["sysctl", "-n", "machdep.cpu.brand_string"], capture_output=True, text=True, timeout=3).stdout.strip()
        with open("/proc/cpuinfo", encoding="utf-8") as f:
            for line in f:
                if line.startswith("model name"):
                    return line.split(":", 1)[1].strip()
    except Exception:
        pass
    return platform.processor() or platform.machine() or "CPU"


def _detect() -> dict:
    import torch  # slow first import (a few seconds), so it runs in the background at startup

    ram_gb = round(psutil.virtual_memory().total / GB, 1)
    info = {
        "torchVersion": torch.__version__,
        "cpuThreads": os.cpu_count() or 1,
        "ramGB": ram_gb,
        "os": platform.system(),
        "cpuName": cpu_name(),
    }
    if torch.cuda.is_available():
        props = torch.cuda.get_device_properties(0)
        info.update(
            kind="cuda",
            deviceName=props.name,
            memoryGB=round(props.total_memory / GB, 1),
            cudaVersion=torch.version.cuda,
            computeCapability=f"{props.major}.{props.minor}",
        )
    elif getattr(torch.backends, "mps", None) is not None and torch.backends.mps.is_available():
        # Apple Silicon: the GPU shares the machine's RAM ("unified memory").
        info.update(kind="mps", deviceName="Apple GPU (Metal)", memoryGB=ram_gb)
    else:
        info.update(kind="cpu", deviceName=cpu_name(), memoryGB=ram_gb)
    return info


def system_info() -> dict:
    global _info
    with _lock:
        if _info is None:
            _info = _detect()
        return _info


def warm_up() -> None:
    threading.Thread(target=system_info, daemon=True).start()
