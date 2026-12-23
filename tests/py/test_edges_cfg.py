"""Tabla de gestos de borde (Plugin.pad_edges) y sus acciones «atrás» y «volver a Steam». python3 tests/py/test_edges_cfg.py"""
import asyncio, json, logging, os, sys, tempfile, types
ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path[:0] = [ROOT, os.path.join(ROOT, "py_modules")]
dk = types.ModuleType("decky"); tmp = tempfile.mkdtemp()
for k in ("DECKY_PLUGIN_SETTINGS_DIR", "DECKY_PLUGIN_RUNTIME_DIR", "DECKY_PLUGIN_LOG_DIR", "DECKY_PLUGIN_DIR", "DECKY_HOME", "DECKY_USER_HOME"):
    setattr(dk, k, tmp)
dk.DECKY_USER = "bazzite"; dk.logger = logging.getLogger("t"); dk.emit = lambda *a, **k: None
sys.modules["decky"] = dk
import main


async def go():
    p = main.Plugin()
    assert (await p.pad_edges())["table"] == {"top": "qam", "bottom": "recents", "left": "switcher", "right": "switcher"}
    # la interfaz manda un borde cada vez: el otro cambio no se pierde
    await p.pad_edges(table={"top": "keyboard"})
    r = await p.pad_edges(table={"left": "back"})
    assert r["table"] == {"top": "keyboard", "bottom": "recents", "left": "back", "right": "switcher"}, r
    await p.pad_edges(table={"left": "inventada", "norte": "qam"})
    assert json.load(open(os.path.join(tmp, "touch-scroll.json")))["edges"]["table"] == {"top": "keyboard", "left": "back"}

    did = []
    async def home(): did.append("home")
    class X:
        def focus_within(self, w): return False
        def focus(self, w): did.append(("foco", w))
        def key(self, k): did.append(k)
        def flush(self): pass
        def wm_class(self, w): return ["firefox"]
    async def kx(): return X()
    p.desktop_home, p._kx, p._front_wid = home, kx, lambda x: 42
    p._tl_combo("edge.action", action="home", edge="right"); p._tl_combo("edge.action", action="back", edge="left")
    await asyncio.sleep(0.05)
    assert did == ["home", ("foco", 42), "alt+Left"], did

asyncio.run(go())
print("test_edges_cfg OK")
