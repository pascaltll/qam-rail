"""Clasificación de tirones (scripts/tirones.py): se ejecuta como script."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from tirones import clasificar, filas_resumen, turnos  # noqa: E402

P = {"ini": 1000, "dur": 100}


def m(t, gpu=20, fallos=0, mem=0, cpu=0):
    return {"t": t, "gpu": gpu, "majflt": fallos, "psi_mem": mem, "psi_cpu": cpu}


def causa(loafs=(), muestras=()):
    return clasificar(P, list(loafs), list(muestras))[0]


assert causa([{"ini": 1000, "dur": 100, "estilo": 0, "scripts": [{"quien": "a", "ms": 60}]}]) == "script"
assert causa([{"ini": 1000, "dur": 100, "estilo": 55, "scripts": []}]) == "estilo y maquetado"
assert causa(muestras=[m(1000), m(1090, fallos=80)]) == "memoria"
assert causa(muestras=[m(1000, gpu=97), m(1050, gpu=99)]) == "gráfica saturada"
assert causa(muestras=[m(1000, cpu=0), m(1090, cpu=70)]) == "procesador ocupado"
assert causa(muestras=[m(1000), m(1050)]).startswith("sin causa")
# un fotograma lento de otro momento no cuenta
assert causa([{"ini": 5000, "dur": 100, "estilo": 0, "scripts": [{"quien": "a", "ms": 90}]}]).startswith("sin causa")
assert causa(muestras=[m(9999999)]).startswith("sin lecturas")
filas = [{"etiqueta": "a", "menu": "m", "peor": p, "gpu": 50} for p in (0, 60, 120, 900)]
r = filas_resumen(filas)[0]
assert (r["n"], r["mediana"], r["max"], r["pct_100"], r["gpu"], r["watts"]) == (4, 90, 900, 50, 50, None)
assert turnos([60, 40, 30], 2) == [60, 40, 30, 30, 40, 60]
print("OK")
