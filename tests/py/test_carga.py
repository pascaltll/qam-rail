"""Cálculos de scripts/carga.py: se ejecuta como script."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from carga import TIPOS, bytes_disco, bytes_red, ajustar, conclusiones, cuanto_llenar, guion, plan, resumir, rotulo_texto  # noqa: E402

p = plan(12)
assert {e["fase"] for e in p} == {"gráfica", "memoria", "cpu+gráfica"} and all(e["segundos"] == 12 for e in p)
r = resumir([10] * 99 + [50], [{"gpu": 90, "temp_gpu": 70}, {"gpu": 100, "temp_gpu": 80}])
assert (r["fps"], r["fps_1"], r["gpu"], r["temp_gpu"]) == (96.2, 20.0, 95, 80)
assert resumir([], [])["fps"] == 0
c = conclusiones([{"fase": "gráfica", "nivel": 10, "fps": 90, "gpu": 99, "mhz": 2000}, {"fase": "gráfica", "nivel": 90, "fps": 30, "gpu": 99, "mhz": 1500}])
assert "nivel=90" in c[0] and "recorte de reloj" in c[1]
assert "faltan 2:05" in rotulo_texto({"texto": "10 W", "fin": 225}, 100, 3, 13) and "escalón 3 de 13" in rotulo_texto(None, 0, 3, 13)
assert cuanto_llenar(6000, 1500) == 4500 and cuanto_llenar(6000, 100) == 4500 and cuanto_llenar(900, 1500) == 0
g = guion("medio", 10, 7)
assert g == guion("medio", 10, 7) and g != guion("medio", 10, 8)
assert sum(e["segundos"] for e in g) == 600 and {"pausa", "carga", "combate"} <= {e["fase"] for e in g}
assert all(512 <= e["mem"] <= 1280 and e["fps"] == 60 and 0.8 <= e["intensidad"] <= 1.2 for e in g)
pesos = [round(sum(e["intensidad"] for e in guion("medio", 10, s)) / len(guion("medio", 10, s)), 2) for s in range(30)]
assert min(pesos) < 0.95 and max(pesos) > 1.05, pesos
media = lambda t, k: sum(e[k] for e in guion(t, 10, 3)) / len(guion(t, 10, 3))
for k in ("nivel", "mem", "cpu", "objetos"):
    assert media("bajo", k) < media("medio", k) < media("alto", k), k
assert ajustar(1.0, 30, TIPOS["medio"]["fps"], 99) < 1 < ajustar(1.0, 60, 60, 40) and ajustar(1.0, 60, 60, 95) == 1.0
assert ajustar(0.2, 1, 60, 99) == 0.2 and ajustar(3.0, 60, 60, 10) == 3.0
ds = "259 0 nvme0n1 10 0 2000 5 0 0 0 0 0 0 0\n259 1 nvme0n1p1 9 0 1000 4 0 0 0 0 0 0 0\n  7 0 loop0 1 0 50 0 0 0 0 0 0 0 0\n"
assert bytes_disco(ds) == 2000 * 512  # el disco, no su partición ni los virtuales
nd = "Inter-|   Rx\n face |bytes packets errs drop fifo frame compressed multicast|bytes\n    lo: 500 1 0 0 0 0 0 0 500 1 0 0 0 0 0 0\n wlan0: 1000 1 0 0 0 0 0 0 300 1 0 0 0 0 0 0\n"
assert bytes_red(nd) == 1300  # sin el bucle local
print("OK")
