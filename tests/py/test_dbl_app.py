"""dev.235: la doble pulsación solo actúa con una app de escritorio delante. python3 tests/py/test_dbl_app.py"""
import asyncio, logging, os, sys, tempfile, time, types

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "py_modules"))
dk = types.ModuleType("decky")
tmp = tempfile.mkdtemp()
for k in ("DECKY_PLUGIN_SETTINGS_DIR", "DECKY_PLUGIN_RUNTIME_DIR", "DECKY_PLUGIN_LOG_DIR", "DECKY_PLUGIN_DIR", "DECKY_HOME", "DECKY_USER_HOME"):
    setattr(dk, k, tmp)
dk.DECKY_USER = "bazzite"; dk.logger = logging.getLogger("t")
sys.modules["decky"] = dk
import main

eventos, vibra = [], []


async def emit(name, *a):
    eventos.append(name)


dk.emit = emit


async def prueba(key):
    eventos.clear(); vibra.clear()
    p = main.Plugin()
    async def front():
        return {"key": key}
    p.desktop_front = front
    p._dbl_rumble = lambda path, ms: vibra.append(path)
    await p._dbl_fire("/dev/input/event17", time.time())


async def todo():
    await prueba(None)          # juego o Steam delante
    assert eventos == [] and vibra == [], (eventos, vibra)
    await prueba("firefox")
    assert eventos == ["qam_double"] and vibra == ["/dev/input/event17"], (eventos, vibra)


asyncio.run(todo())
print("ok")
