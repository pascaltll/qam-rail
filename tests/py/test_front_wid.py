"""dev.142: las teclas van a la ventana que gamescope MUESTRA, no a la primera que QAM anotó. python3 tests/py/test_front_wid.py"""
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


class X:
    def __init__(self, shown, base): self.p = {"GAMESCOPE_FOCUSED_WINDOW": shown, "GAMESCOPECTRL_BASELAYER_APPID": base}
    def cardinals(self, name, wid=None): return self.p.get(name, [])


gid = main.qam_desktop.app_gameid
p = main.Plugin()
# Edge en la Ally (29-nov): la primera ventana anotada ya no era la visible y las teclas se perdían
p._claims_v = {"0x340000e": "com.microsoft.Edge", "0x3400003": "com.microsoft.Edge", "0x10": "qam:ytmini", "0x20": "firefox"}
base = [gid("com.microsoft.Edge"), gid("firefox")]
assert p._front_wid(X([0x3400003], base)) == 0x3400003
# sin dato de gamescope, o si muestra algo que no es una app nuestra (Steam, un menú, el mini-reproductor): como antes
assert p._front_wid(X([], base)) == 0x340000e
assert p._front_wid(X([0x999], base)) == 0x340000e
assert p._front_wid(X([0x10], base)) == 0x340000e
assert p._front_wid(X([0x999], [769])) is None
print("OK")
