"""Parte pura de scripts/bp_teclado.py (alineación de filas y veredicto). python3 tests/py/test_bp_teclado.py"""
import importlib.util, io, os, contextlib

spec = importlib.util.spec_from_file_location("bp_teclado", os.path.join(os.path.dirname(__file__), "..", "..", "scripts", "bp_teclado.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

# 10 columnas de 90 px con huecos de 5: todas las filas llenan 0..905
col = lambda i, w=1: (i * 95.0, i * 95.0 + w * 95.0 - 5)
fila10 = [col(i) for i in range(10)]
z_m = [col(0, 1.5)] + [(142.5 + i * 95.0, 142.5 + i * 95.0 + 90.0) for i in range(7)] + [(807.5, 905.0 - 0.0)]
assert m.alineada([fila10, fila10]) == []
assert m.alineada([]) == ["no hay filas"]
# una fila que termina antes: se detecta el borde derecho
corta = fila10[:-1] + [(855.0, 880.0)]
assert any("derechos" in f for f in m.alineada([fila10, corta]))
tarde = [(10.0, 99.0)] + fila10[1:]
assert any("izquierdos" in f for f in m.alineada([fila10, tarde]))

# cortes: la fila de abajo cae en líneas de la de arriba
arriba = [(0.0, 140.0), (145.0, 235.0), (240.0, 330.0), (335.0, 425.0)]
abajo_ok = [(0.0, 140.0), (145.0, 330.0), (335.0, 425.0)]
assert m.cortes_ok(arriba, abajo_ok) == []
abajo_mal = [(0.0, 140.0), (145.0, 300.0), (305.0, 425.0)]
mal = m.cortes_ok(arriba, abajo_mal)
assert len(mal) == 2 and all("sin línea" in x for x in mal), mal
# tolerancia de 1,5 px (subpíxeles del navegador)
assert m.cortes_ok(arriba, [(0.4, 139.2), (145.9, 330.9), (334.2, 425.8)]) == []

# veredicto: código de salida y texto
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    assert m.veredicto([("a", True, ""), ("b", True, "x")]) == 0
    assert m.veredicto([("a", True, ""), ("b", False, "mal")]) == 1
out = buf.getvalue()
assert "OK    a" in out and "FALLA b — mal" in out and "1/2 bien; fallan: b" in out, out
print("TODO OK test_bp_teclado")

# ---- cruceta: movimientos razonables (el fallo de dev.120: Abajo iba a la tecla de la derecha)
def t(row, cx, w=80): return {"row": row, "cx": cx, "w": w}
assert m.mov_ok("Down", t(2, 500), t(3, 520)) is None                      # abajo: fila siguiente, casi misma columna
assert "fila" in m.mov_ok("Down", t(2, 500), t(2, 590))                    # abajo fue a la derecha (el fallo medido)
assert "columna" in m.mov_ok("Down", t(2, 500), t(3, 900))                 # bajó pero saltó de columna
assert m.mov_ok("Down", t(4, 500), t(4, 500)) is None                      # borde de abajo: se queda
assert m.mov_ok("Up", t(0, 500), t(-1, 480)) is None                       # arriba de la fila 0 está la barra (✕)
assert "fila" in m.mov_ok("Up", t(2, 500), t(2, 410))                      # arriba fue a la izquierda (el fallo medido)
assert m.mov_ok("Up", t(-1, 800), t(-1, 800)) is None                      # borde de arriba
assert m.mov_ok("Right", t(2, 500), t(2, 590)) is None
assert "no se movió" in m.mov_ok("Right", t(2, 500), t(2, 500))
assert "otro lado" in m.mov_ok("Right", t(2, 500), t(2, 410))
assert "fila" in m.mov_ok("Left", t(2, 500), t(3, 410))
assert m.mov_ok("Left", t(2, 500), t(2, 410)) is None
assert "sin foco" in m.mov_ok("Down", None, t(1, 1))
print("TODO OK test_bp_teclado (cruceta)")

# ---- transición: nodo de PipeWire, métrica de comparación y fotogramas malos
import json as _j
dump = _j.dumps([{"id": 77, "info": {"props": {"media.class": "Video/Device"}}}, {"id": 146, "info": {"props": {"media.class": "Video/Source", "node.name": "gamescope"}}},
                 {"id": 9, "info": {"props": {"media.class": "Audio/Sink", "node.name": "gamescope-audio"}}}])
assert m.nodo_gamescope(dump) == 146
assert m.nodo_gamescope("[]") is None and m.nodo_gamescope("no es json") is None and m.nodo_gamescope(_j.dumps([{"id": 1}])) is None
assert m.parsear_rmse("1234.5 (0.0188)") == 0.0188 and m.parsear_rmse("0 (0)") == 0.0 and m.parsear_rmse("error") is None and m.parsear_rmse("") is None
assert m.fotogramas_malos([0.0, 0.004, 0.019, 0.03, 0.067, 0.02]) == [3, 4]            # medidos con la pantalla de inicio de Steam encima: sube hasta 0,067
assert m.fotogramas_malos([0.001, 0.003, 0.002, 0.004, 0.0]) == []                   # todo bien: solo el parpadeo del cursor del navegador
assert m.fotogramas_malos([0.0, 0.05, 0.08], umbral=0.1) == [] and m.fotogramas_malos([]) == [] and m.fotogramas_malos([None, 0.5]) == [1]
print("TODO OK test_bp_teclado (transición)")

# ---- animación de entrada: no se mide hasta que está opaco y quieto (en la Ally se midió a 0,54 de opacidad, 12 px más abajo)
med = lambda op, y: {"opacity": op, "wrap": [0, y, 902, y + 265], "rows": [[{"r": [0, y, 80, y + 40]}]]}
assert not m.asentado(None, med(1, 243))
assert not m.asentado(med(0.5, 255), med(0.54, 255))      # a medias
assert not m.asentado(med(1, 250), med(1, 243))           # opaco pero aún subiendo
assert m.asentado(med(1, 243), med(1, 243))
print("TODO OK test_bp_teclado (animación)")
