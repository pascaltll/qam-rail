import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from estrategias import VARIANTES, resumen

x = lambda p, foco=True: {"marco": 10, "contenido": 20, "paron": p, "foco": foco, "nodos": 100}
r = resumen([x(100), x(300, False), x(200)])
assert (r["n"], r["paron"], r["lentas"], r["sin_foco"]) == (3, 200, 1, 1)
assert resumen([]) == {"n": 0}
assert len(set(VARIANTES.values())) == 4
print("ok")
from matriz import coincide
assert coincide("python3\x00/x/carga.py\x00fija\x00--nivel\x00220\x00--minutos\x0030\x00", "fija --nivel 220 --minutos 30")
assert not coincide("python3\x00/x/carga.py\x00fija\x00--nivel\x00220\x00", "fija --nivel 90")
print("ok")
