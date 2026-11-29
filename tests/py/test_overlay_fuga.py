"""dev.151: abrir el QAM con el teclado abierto dejaba la capa de Steam subida para siempre. python3 tests/py/test_overlay_fuga.py"""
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
    writes.clear()
    # la secuencia de la Ally (29-nov 11:04)
    await p.desktop_overlay(True, "teclado"); await p.qam_event("kb.abre")
    await p.desktop_overlay(True, "panel")
    await p.desktop_overlay(False, "teclado")                 # el teclado suelta la capa, pero su pantalla tarda 10 s en irse
    await p.desktop_overlay(True, "teclado")                  # el vigilante cree que sigue abierto y la vuelve a pedir
    await p.desktop_overlay(False, "panel")
    await p.qam_event("kb.cierra")                            # la pantalla del teclado desaparece
    assert p.__dict__.get("_ov_owners") == set(), p.__dict__.get("_ov_owners")
    assert writes[-1] == 0, writes
    # y el panel vuelve a poder bajarla
    writes.clear()
    await p.desktop_overlay(True, "panel"); await p.desktop_overlay(False, "panel")
    assert writes == [1, 0], writes
    # cerrar normalmente no escribe de más
    writes.clear()
    await p.desktop_overlay(True, "teclado"); await p.desktop_overlay(False, "teclado"); await p.qam_event("kb.cierra")
    assert writes == [1, 0], writes


asyncio.run(go())
print("OK")
