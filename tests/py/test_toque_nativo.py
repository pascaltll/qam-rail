"""dev.144: toque nativo en navegadores (gamescope entrega los dedos a la app; QAM solo mira). python3 tests/py/test_toque_nativo.py"""
import logging, os, sys, tempfile, types

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, ROOT); sys.path.insert(0, os.path.join(ROOT, "py_modules"))
dk = types.ModuleType("decky")
tmp = tempfile.mkdtemp()
for k in ("DECKY_PLUGIN_SETTINGS_DIR", "DECKY_PLUGIN_RUNTIME_DIR", "DECKY_PLUGIN_LOG_DIR", "DECKY_PLUGIN_DIR", "DECKY_HOME", "DECKY_USER_HOME"):
    setattr(dk, k, tmp)
dk.DECKY_USER = "bazzite"; dk.logger = logging.getLogger("t"); dk.emit = lambda *a, **k: None
sys.modules["decky"] = dk
import main


import asyncio
import qam_pad as q


class X:
    def __init__(self): self.mode = 1; self.moves = []; self.writes = []
    def root(self): return 99
    def cardinals(self, name, wid=None): return [self.mode] if name == "STEAM_TOUCH_CLICK_MODE" else []
    def set_cardinal(self, wid, name, val): self.mode = val; self.writes.append(val); return True
    def flush(self): pass


r = q.PadRunner(lambda: set(), None, lambda *a: None, lambda: True)
r._x = x = X()
# encender guarda el modo anterior; repetir no lo pisa; apagar lo devuelve
r._set_native(True); r._set_native(True)
assert x.mode == 4 and r._native
x.mode = 1; r._set_native(True)          # Steam lo cambió: se repone
assert x.mode == 4
r._set_native(False)
assert x.mode == 1 and not r._native
r._set_native(False)
assert x.writes == [4, 4, 1], x.writes   # apagar dos veces no escribe

# en nativo QAM no hace clics ni selecciona: del toque solo quedan «mirar si es un texto» y «dos dedos → teclado»
acts = [("move", 5, 6), ("down", 1), ("up", 1), ("log", "toque"), ("tap", 5, 6)]
assert r._native_actions(acts, 10.0) == [("move", 5, 6), ("tap", 5, 6)]
assert r._native_actions([("move", 1, 1), ("down", 3), ("up", 3)], 10.0) == []
assert r._native_actions([("kb",)], 10.0) == [("kb",)]
# un toque que solo frena la inercia de la página no abre el teclado
r._native_fling_until = 11.0
assert r._native_actions(acts, 10.5) == []
assert r._native_actions(acts, 11.5) == [("move", 5, 6), ("tap", 5, 6)]

# ajustes: «native» se guarda, y pantalla completa o nativo solos también (antes se ignoraban)
assert main.qam_desktop.clean_opts({})["native"] is False
p = main.Plugin(); store = {}
async def find(self, key): return {"key": key}
main.Plugin._desk_find = find
main.qam_desktop.browser_kind = lambda app: "chromium"
p._desk_opts = lambda: dict(store)


def call(**kw):
    out = asyncio.run(p.desktop_opts("com.microsoft.Edge", **kw))
    import json
    try:
        with open(main._path("desktop-opts.json")) as fh:
            store.update(json.load(fh))
    except OSError:
        pass
    return out


assert call(fullscreen=False)["fullscreen"] is False and store["com.microsoft.Edge"]["fullscreen"] is False
assert call(native=True)["native"] is True and store["com.microsoft.Edge"]["native"] is True
assert call(scale=1.5)["native"] is True   # cambiar otra cosa no lo apaga

# solo la app de delante, si es Chromium y lo tiene encendido
class F:
    def __init__(self, w): self.w = w
    def cardinals(self, name, wid=None): return [self.w] if name == "GAMESCOPE_FOCUSED_WINDOW" else []


p._claims_v = {"0x1": "com.microsoft.Edge", "0x2": "org.mozilla.firefox"}
p._desk_opts = lambda: {"com.microsoft.Edge": {"native": True}, "org.mozilla.firefox": {"native": True}}
assert p._touch_native(F(1)) is True and p._touch_native(F(2)) is False
p._desk_opts = lambda: {}
assert p._touch_native(F(1)) is False
print("OK")
