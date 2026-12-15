"""Cálculos de scripts/consumo.py: se ejecuta como script."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from consumo import resumen, tabla  # noqa: E402

r = resumen([{"gpu": n, "watts": None} for n in range(0, 101, 10)])
assert r == {"gpu": [50, 10, 90]}, r
t = tabla([{"nombre": "Metro", "resumen": r}])
assert "| Metro | 50 (10–90) | —" in t
print("OK")
