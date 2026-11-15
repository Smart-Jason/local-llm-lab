"""Live hardware telemetry: CPU, RAM, and (if present) NVIDIA GPU usage.

Reads are cheap (well under a millisecond), so the UI can poll once a second.
"""

from __future__ import annotations

import os
import time
from dataclasses import asdict, dataclass

import psutil

GB = 1024**3

try:  # nvidia-ml-py: the same library nvidia-smi uses
    import pynvml

    pynvml.nvmlInit()
    _NVML_HANDLE = pynvml.nvmlDeviceGetHandleByIndex(0)
except Exception:  # no NVIDIA GPU or no driver
    pynvml = None
    _NVML_HANDLE = None

_PROC = psutil.Process(os.getpid())
psutil.cpu_percent(interval=None)  # first call primes the counter


@dataclass
class GpuSnapshot:
    name: str
    util_percent: float
    vram_used_gb: float
    vram_total_gb: float
    temperature_c: float | None


@dataclass
class Snapshot:
    timestamp: float
    cpu_percent: float
    ram_used_gb: float
    ram_total_gb: float
    process_ram_gb: float
    gpu: GpuSnapshot | None


def _gpu() -> GpuSnapshot | None:
    if _NVML_HANDLE is None:
        return None
    try:
        mem = pynvml.nvmlDeviceGetMemoryInfo(_NVML_HANDLE)
        util = pynvml.nvmlDeviceGetUtilizationRates(_NVML_HANDLE)
        try:
            temp = float(pynvml.nvmlDeviceGetTemperature(_NVML_HANDLE, pynvml.NVML_TEMPERATURE_GPU))
        except Exception:
            temp = None
        name = pynvml.nvmlDeviceGetName(_NVML_HANDLE)
        return GpuSnapshot(
            name=name.decode() if isinstance(name, bytes) else name,
            util_percent=float(util.gpu),
            vram_used_gb=round(mem.used / GB, 2),
            vram_total_gb=round(mem.total / GB, 2),
            temperature_c=temp,
        )
    except Exception:
        return None


def snapshot() -> dict:
    vm = psutil.virtual_memory()
    snap = Snapshot(
        timestamp=time.time(),
        cpu_percent=psutil.cpu_percent(interval=None),
        ram_used_gb=round((vm.total - vm.available) / GB, 2),
        ram_total_gb=round(vm.total / GB, 2),
        process_ram_gb=round(_PROC.memory_info().rss / GB, 2),
        gpu=_gpu(),
    )
    return asdict(snap)
