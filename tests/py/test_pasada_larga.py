import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from pasada_larga import dormido_durante, final, orden

assert orden(4, 20, "10,15", "40") == ["--minutos", "240", "--bloque", "20", "--juego", "--vatios", "10,15", "--limites", "40"]
assert dormido_durante((1000.0, 900.0), (1500.0, 1300.0)) == 100  # 500 s de pared, 400 de reloj que no duerme
assert dormido_durante((1000.0, 900.0), (1400.0, 1300.0)) == 0
assert final(0, "x", 0, True)["terminó_bien"] and not final(1, "x", 0, True)["terminó_bien"] and not final(0, "x", 0, False)["terminó_bien"]
print("ok")
