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
