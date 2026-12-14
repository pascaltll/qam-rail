"""Cálculos de scripts/carga.py: se ejecuta como script."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from carga import conclusiones, cuanto_llenar, plan, resumir, rotulo_texto  # noqa: E402

p = plan(12)
assert {e["fase"] for e in p} == {"gráfica", "memoria", "cpu+gráfica"} and all(e["segundos"] == 12 for e in p)
r = resumir([10] * 99 + [50], [{"gpu": 90, "temp_gpu": 70}, {"gpu": 100, "temp_gpu": 80}])
assert (r["fps"], r["fps_1"], r["gpu"], r["temp_gpu"]) == (96.2, 20.0, 95, 80)
assert resumir([], [])["fps"] == 0
c = conclusiones([{"fase": "gráfica", "nivel": 10, "fps": 90, "gpu": 99, "mhz": 2000}, {"fase": "gráfica", "nivel": 90, "fps": 30, "gpu": 99, "mhz": 1500}])
assert "nivel=90" in c[0] and "recorte de reloj" in c[1]
assert "faltan 2:05" in rotulo_texto({"texto": "10 W", "fin": 225}, 100, 3, 13) and "escalón 3 de 13" in rotulo_texto(None, 0, 3, 13)
assert cuanto_llenar(6000, 1500) == 4500 and cuanto_llenar(6000, 100) == 4500 and cuanto_llenar(900, 1500) == 0
print("OK")
