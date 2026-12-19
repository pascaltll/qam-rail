"""Cálculos de scripts/suspender.py: se ejecuta como script."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from suspender import diferencias, dormido  # noqa: E402

a = {"panel": True, "vatios": "15", "fps": 60}
assert diferencias(a, {"panel": True, "vatios": "15", "fps": 58}) == []
assert diferencias(a, {"panel": False, "vatios": "25", "fps": 30}) == ["panel: True → False", "vatios: 15 → 25", "fps: 60 → 30"]
assert diferencias(a, {"panel": True, "vatios": "15", "fps": None}) == ["fps: 60 → None"]
assert dormido() >= -1
print("OK")
