"""Run at the end of installation: proves PyTorch imports and can do math on the chosen device.

The app runs it after automatic setup, and step-by-step setup asks the user to run it.
"""

import json
import platform

import torch

info = {"torchVersion": torch.__version__, "cudaVersion": torch.version.cuda}
if torch.cuda.is_available():
    device = "cuda"
    info["deviceName"] = torch.cuda.get_device_name(0)
elif getattr(torch.backends, "mps", None) is not None and torch.backends.mps.is_available():
    device = "mps"
    info["deviceName"] = "Apple GPU (Metal)"
else:
    device = "cpu"
    info["deviceName"] = platform.processor() or platform.machine() or "CPU"
info["device"] = device

# A tiny matrix multiply. If the GPU build has no kernels for this card, this is where it fails.
x = torch.ones(64, 64, device=device)
assert float((x @ x)[0, 0]) == 64.0

# Readable lines for people who run this script themselves; the app reads the last line.
print(f"PyTorch {torch.__version__}")
print(f"Device: {device} ({info['deviceName']})")
print("Test calculation (64 x 64 matrix multiply): OK")
print("LLL_VERIFY " + json.dumps(info), flush=True)
