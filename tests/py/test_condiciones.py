import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from condiciones import CONDICIONES, orden_temas, resumir_sistema

assert orden_temas(["a", "b"], 0) == ["a", "b"] and orden_temas(["a", "b"], 1) == ["b", "a"]
r = resumir_sistema([{"temp_cpu": 60, "ram_libre_mb": 3000, "fps": None}, {"temp_cpu": 80, "ram_libre_mb": 1600, "fps": 40}])
assert r == {"temp_cpu": 80, "ram_libre_mb": 1600, "fps": 40}
assert len({c[0] for c in CONDICIONES}) == len(CONDICIONES)
print("OK")
