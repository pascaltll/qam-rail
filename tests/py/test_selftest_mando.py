"""Escena «mando» de la autoprueba: ¿el navegador ve el control (navigator.getGamepads, lo que usa Xbox Cloud Gaming)?"""
import asyncio, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_selftest as st
import qam_selftest_page as pg

assert "getGamepads" in pg.PAGE and "id=s_mando" in pg.PAGE and "'mando'" in pg.PAGE

pad = {"id": "045e-028e-Microsoft X-Box 360 pad", "map": "standard", "b": 17, "a": 4, "p": [0], "ax": []}
ok, det = st.gamepad_result([pad])
assert ok and "standard" in det and "17 botones" in det and "pulsados: 0" in det
ok, det = st.gamepad_result([dict(pad, map="", p=[], ax=[1])])
assert ok and "sin mapeo estándar" in det and "ejes movidos: 1" in det
ok, det = st.gamepad_result([dict(pad, p=[])])             # conectado pero nada pulsado: no demuestra que lleguen las pulsaciones
assert not ok and "no llegó ninguna pulsación" in det
ok, det = st.gamepad_result([])
assert not ok and "no vio ningún mando" in det
ok, det = st.gamepad_result([{"api": False}])
assert not ok and "no tiene" in det

class Probe:
    def __init__(self, evs): self.events, self.cmd, self.evs = [], {"n": 0, "scene": "base"}, evs
    def mark(self): return len(self.events)
    def since(self, i, kind=None): return [e for e in self.events[i:] if kind is None or e["k"] == kind]
    async def wait(self, i, kind, pred=None, timeout=1.0):
        if kind == "scene":
            self.events += [{"k": "gp", "d": d, "t": 0} for d in self.evs]
            return {"k": "scene", "d": {"n": "mando", "rects": {}}, "t": 0}
        for e in self.events[i:]:
            if e["k"] == kind and (pred is None or pred(e["d"])): return e
        return None

async def run(evs):
    t = st.SelfTest(None, None, None)
    t.probe = Probe(evs)
    await t.s_mando()
    return t.steps[-1]

assert asyncio.run(run([pad]))["ok"] is True
assert asyncio.run(run([]))["ok"] is False
print("test_selftest_mando OK")
