import json, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from carga import escenas
from resistencia import crecimiento, errores_nuevos, veredicto

assert crecimiento([0, 5, 6, 7, 8]) == 1.0 and crecimiento([9, 5, 5, 5]) == 0.0 and crecimiento([1, 2]) == 0.0
log = [json.dumps({"t": 5, "ev": "ui.js.error", "msg": "x"}), json.dumps({"t": 20, "ev": "ui.js.error", "msg": "y"}), "basura",
       json.dumps({"t": 30, "ev": "ui.panel.abre"})]
assert list(errores_nuevos(log, 10).values()) == [1]
assert veredicto({}, {}, {"arboles": 0.0}) == ["sin fallos detectados en lo recorrido"]
assert veredicto({"el panel no abre": 2}, {}, {"arboles": 1.0})[1].startswith("crece sin parar")
e = escenas(10, 45)
assert len(e) == 13 and e[0]["fase"] == "indie ligero" and e[7]["fase"] == "indie ligero"
print("ok")
