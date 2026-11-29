"""dev.148: Zoom + y Zoom − (Ctrl + «=» / «-») se rechazaban. python3 tests/py/test_kb_atajos.py"""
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


class X:
    def __init__(self): self.sent = []
    def focus_within(self, w): return True
    def focus_window(self): return 1
    def key(self, combo, gap=None): self.sent.append(combo)
    def flush(self): pass


p = main.Plugin(); x = X()
async def kx(): return x
p._kx = kx; p._front_wid = lambda _x: 1; p._tag_log = lambda *a: None
for text in ("=", "-", "0", "a"):
    assert asyncio.run(p.desktop_key(text=text, mods=["ctrl"]))["ok"], text
assert x.sent == ["ctrl+equal", "ctrl+minus", "ctrl+0", "ctrl+a"], x.sent
r = asyncio.run(p.desktop_key(text="€", mods=["ctrl"]))
assert r["ok"] is False and r["error"], r   # con motivo: antes salía «sin respuesta»
print("OK")
