"""El servicio de KDE Connect se arranca con pantalla antes de abrir la app. Con busctl/systemd-run falsos. python3 tests/py/test_kdeconnect.py"""
import asyncio, logging, os, sys, tempfile, types
ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path[:0] = [ROOT, os.path.join(ROOT, "py_modules")]
dk = types.ModuleType("decky"); tmp = tempfile.mkdtemp()
for k in ("DECKY_PLUGIN_SETTINGS_DIR", "DECKY_PLUGIN_RUNTIME_DIR", "DECKY_PLUGIN_LOG_DIR", "DECKY_PLUGIN_DIR", "DECKY_HOME", "DECKY_USER_HOME"):
    setattr(dk, k, tmp)
dk.DECKY_USER = "bazzite"; dk.logger = logging.getLogger("t"); dk.emit = lambda *a, **k: None
sys.modules["decky"] = dk
import main
b = os.path.join(tmp, "bin"); os.mkdir(b)
for n, t in (("busctl", f'[ -e {tmp}/vivo ] && echo "b true" || echo "b false"'), ("systemd-run", f'echo "$@" >> {tmp}/orden; touch {tmp}/vivo'), ("kdeconnectd", "")):
    with open(f"{b}/{n}", "w") as fh: fh.write(f"#!/bin/sh\n{t}\n")
    os.chmod(f"{b}/{n}", 0o755)
os.environ["PATH"] = b + ":" + os.environ["PATH"]


async def go():
    p = main.Plugin(); p._user_env = lambda: dict(os.environ)
    await p._kdeconnect_ready([], ":0")
    got = open(f"{tmp}/orden").read()
    assert "--setenv=DISPLAY=:0" in got and got.strip().endswith("kdeconnectd"), got
    await p._kdeconnect_ready([], ":0")   # ya en marcha: no se lanza otro
    assert open(f"{tmp}/orden").read() == got

asyncio.run(go())
print("test_kdeconnect OK")
