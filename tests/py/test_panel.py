import json
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from panel import balance, avance, comparable, comparar_temas, diferencia, estado, filas_condiciones, historia, parsear_informe, pendientes, renombrar, situacion_actual, tiempos, version_en, versiones

t = """# Prueba de resistencia · 2026-12-15 00:25

30 min · 52 vueltas · condiciones: 10 W/40 FPS, 25 W/60 FPS

## Qué arreglar
- sin fallos detectados en lo recorrido

## Parones por acción (ms)
| Acción | veces con parón | mediana | peor |
|---|---|---|---|
| abrir panel | 52 | 550 | 767 |

## Salud (primera → última vuelta, cambio por vuelta)
- arboles: 10 → 10 (+0.0)
"""
p = parsear_informe(t)
assert p["vueltas"] == 52 and p["avisos"] == [] and p["acciones"] == {"abrir panel": {"veces": 52, "mediana": 550, "peor": 767}} and p["salud"] == {"arboles": [10, 10]}
assert parsear_informe("nada") is None
assert [estado(None, 1), estado(100, 80), estado(100, 130), estado(100, 105)] == ["sin referencia", "mejora", "empeora", "igual"]
corta = {**p, "id": "a", "minutos": 4}
antes = {**p, "id": "b", "acciones": {"abrir panel": {"veces": 1, "mediana": 800, "peor": 900}}}
assert not comparable(corta, p)
a = avance([corta, antes, {**p, "id": "c"}])
assert a["referencia"] == "b" and a["acciones"][0]["estado"] == "mejora" and avance([corta, {**p, "id": "c"}])["referencia"] is None
assert versiones("# x\n## dev.2\n- uno\n\n## dev.1\n- dos\n")[0] == {"version": "dev.2", "puntos": ["uno"]}
h = historia([(2, 200, {"kb": 20}), (1, 100, {"kb": 5})], {"kb": 30})
assert [(x["version"], x["kb"]) for x in h] == [("dev.1", 20), ("dev.2", 30)]
assert version_en(150, h) == "dev.1" and version_en(50, h) == "" and version_en(999, h) == "dev.2"
t = tiempos(h, [(150, "panel", 10), (160, "panel", 30), (10, "panel", 999)], [{**p, "version": "dev.2"}, {**p, "version": "dev.1", "minutos": 4}])
assert t[0]["versiones"] == {"dev.1": {"panel": 20}} and t[1]["versiones"] == {"dev.2": {"abrir panel": 550}}
v = lambda n: {**p, "version": n}
assert avance([{**antes, "version": "dev.1"}, {**v("dev.1"), "id": "c"}])["acciones"][0]["estado"] == "variación"
assert avance([{**antes, "version": "dev.1"}, {**v("dev.2"), "id": "c"}])["acciones"][0]["estado"] == "mejora"
assert [diferencia(100, 115), diferencia(100, 200), diferencia(400, 200), diferencia(0, 15)] == ["igual", "más", "menos", "igual"]
d = {"condiciones": [{"id": "j", "nombre": "juego", "tema": t, "acciones": {"x": v}} for t, v in (("libreta", [100, 200, 300]), ("clasico", [50, 60, 70]))]}
g = comparar_temas(filas_condiciones(d))
assert g[0]["temas"] == ["libreta", "clasico"] and g[0]["acciones"] == [{"nombre": "x", "a": 200, "b": 60, "dif": "menos"}] and g[0]["n"] == 3
s = situacion_actual([p, {**p, "acciones": {"abrir panel": {"veces": 1, "mediana": 50, "peor": 60}}}], {"filas": [{"nombre": "calor", "ms": {"abrir panel": 900}}]})
assert s[0]["tipica"] == 300 and (s[0]["min"], s[0]["max"], s[0]["peor"]) == (50, 550, 767) and s[0]["dificil"] == [900, "calor"] and not s[0]["cumple"]
assert pendientes("# t\n\n- a\n- b\n") == ["a", "b"]
assert renombrar({"QAM de Steam": 1, "cerrar QAM de Steam": 2, "x": 3}, None) == {"abrir panel (tras el menú)": 1, "x": 3}
assert renombrar({"QAM de Steam": 1}, True) == {"QAM de Steam": 1}
b = balance([{"area": "a", "antes": 100, "ahora": 50}, {"area": "b", "antes": 100, "ahora": 200}, {"area": "c", "antes": 232, "ahora": 214},
             {"area": "d", "antes": 210, "ahora": 0, "estado": "pendiente"}, {"area": "e"}])
assert [x["estado"] for x in b] == ["mejora", "peor", "igual", "pendiente", "sin medir"] and b[0]["unidad"] == "ms"
assert len(json.load(open(os.path.join(os.path.dirname(__file__), "..", "..", "docs", "balance.json")))) > 5
print("ok")
