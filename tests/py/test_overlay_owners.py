"""dev.123: el overlay de Steam tiene varios dueños (panel, teclado): cerrar uno no lo baja si el otro sigue abierto. python3 tests/py/test_overlay_owners.py"""
import asyncio, logging, os, sys, tempfile, types

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, ROOT); sys.path.insert(0, os.path.join(ROOT, "py_modules"))
dk = types.ModuleType("decky")
tmp = tempfile.mkdtemp()
for k in ("DECKY_PLUGIN_SETTINGS_DIR", "DECKY_PLUGIN_RUNTIME_DIR", "DECKY_PLUGIN_LOG_DIR", "DECKY_PLUGIN_DIR", "DECKY_HOME", "DECKY_USER_HOME"):
    setattr(dk, k, tmp)
dk.DECKY_USER = "bazzite"; dk.logger = logging.getLogger("t"); dk.emit = lambda *a, **k: None
sys.modules["decky"] = dk
import main

writes = []
async def sess(self): return ["env"], {"DISPLAY": ":0"}
async def swid(self, prefix, display, fresh=False): return "0x2600035"
async def setx(self, wid, val): writes.append(val); return 0
async def running(self): return {"keys": ["firefox"]}
main.Plugin._user_session = sess; main.Plugin._steam_wid = swid; main.Plugin._set_overlay_x = setx; main.Plugin.desktop_running = running


async def go():
    p = main.Plugin(); p._claims_v = {"0x3400016": "firefox"}
    # panel solo: sube y baja
    writes.clear()
    assert (await p.desktop_overlay(True, "panel"))["ok"]; assert writes == [1]
    assert (await p.desktop_overlay(False, "panel"))["ok"]; assert writes == [1, 0], writes

    # el caso medido en la Ally (13:01): teclado abierto → se abre y se cierra el panel → el teclado NO debe quedarse sin overlay
    writes.clear()
    await p.desktop_overlay(True, "teclado"); await p.desktop_overlay(True, "panel")
    r = await p.desktop_overlay(False, "panel")
    assert r.get("skipped") and r["owners"] == ["teclado"], r
    assert writes == [1, 1], writes                      # nunca se escribió un 0
    r = await p.desktop_overlay(False, "teclado")
    assert writes[-1] == 0 and not r.get("skipped"), (writes, r)   # al cerrar el último, baja

    # al revés: panel abierto, se abre y cierra el teclado
    writes.clear()
    await p.desktop_overlay(True, "panel"); await p.desktop_overlay(True, "teclado")
    assert (await p.desktop_overlay(False, "teclado")).get("skipped")
    assert 0 not in writes
    await p.desktop_overlay(False, "panel"); assert writes[-1] == 0

    # un «off» repetido o sin «on» no rompe ni deja dueños colgados
    writes.clear()
    await p.desktop_overlay(False, "panel"); await p.desktop_overlay(False, "teclado")
    assert writes == [] and p._ov_owners == set()
    await p.desktop_overlay(True, "panel"); await p.desktop_overlay(False, "panel"); await p.desktop_overlay(False, "panel")
    assert writes == [1, 0]

    # descargar el plugin baja todo, aunque quedaran dueños
    writes.clear()
    await p.desktop_overlay(True, "teclado"); await p.desktop_overlay(True, "panel")
    await p.desktop_overlay(False, "descarga")
    assert writes[-1] == 0 and p._ov_owners == set(), (writes, p._ov_owners)

    # sin app de escritorio delante no se sube ni se anota dueño
    q = main.Plugin(); q._claims_v = {}
    async def norun(self): return {"keys": []}
    main.Plugin.desktop_running = norun
    writes.clear()
    assert (await q.desktop_overlay(True, "teclado")).get("skipped") and writes == [] and not q.__dict__.get("_ov_owners")

asyncio.run(go())
print("TODO OK test_overlay_owners")
