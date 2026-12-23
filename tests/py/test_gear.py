"""Abrir AppImages desde Gear Lever en Game Mode (qam_gear + Plugin._gear_step). Sin abrir nada: el `flatpak-spawn` real se sustituye por uno falso.
python3 tests/py/test_gear.py"""
import asyncio, logging, os, stat, subprocess, sys, tempfile, threading, time, types

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "py_modules"))
dk = types.ModuleType("decky")
tmp = tempfile.mkdtemp()
for k in ("DECKY_PLUGIN_SETTINGS_DIR", "DECKY_PLUGIN_RUNTIME_DIR", "DECKY_PLUGIN_LOG_DIR", "DECKY_PLUGIN_DIR", "DECKY_HOME", "DECKY_USER_HOME"):
    setattr(dk, k, tmp)
dk.DECKY_USER = "bazzite"; dk.logger = logging.getLogger("t"); dk.emit = lambda *a, **k: None
sys.modules["decky"] = dk
import main
import qam_desktop as d
import qam_gear as g

AI = tmp + "/AppImages/hydra.appimage"
DESK = f"[Desktop Entry]\nType=Application\nName=Hydra\nTryExec={AI}\nExec=env DESKTOPINTEGRATION=1 {AI} --no-sandbox %U\nCategories=Game;\n"


def spawn(folder, *args):
    """Ejecuta nuestro flatpak-spawn con uno «real» que solo repite lo que recibe."""
    real = os.path.join(tmp, "real")
    with open(real, "w") as fh:
        fh.write('#!/bin/sh\necho "$@"\n')
    os.chmod(real, stat.S_IRWXU)
    env = {**os.environ, "QAM_GEAR_REAL": real, "QAM_GEAR_DISPLAY": ":0"}
    return subprocess.run([os.path.join(folder, "flatpak-spawn"), *args], env=env, capture_output=True, text=True, timeout=10).stdout.strip()


def test_shim():
    f = g.install(os.path.join(tmp, "bin con espacio"))
    assert spawn(f, "--host", "which", "gtk-launch") == "--host --env=DISPLAY=:0 which gtk-launch"
    assert spawn(f, "--otra", "x") == "--otra x"
    assert spawn(f, "--host", "/x/a b.AppImage", "--uno") == "--host --env=DISPLAY=:0 /x/a b.AppImage --uno"
    # nadie recoge el pedido: a los 2 s lo abre él, con DISPLAY
    assert spawn(f, "--host", "gtk-launch", "hydra.desktop") == "--host --env=DISPLAY=:0 gtk-launch hydra.desktop"
    assert g.asked(f) is None

    # el plugin lo recoge: no se abre dos veces
    got = []
    def plugin():
        for _ in range(100):
            if g.asked(f):
                got.append(g.asked(f)); g.drop(f); return
            time.sleep(0.02)
    t = threading.Thread(target=plugin); t.start()
    assert spawn(f, "--host", "gtk-launch", "hydra.desktop") == ""
    t.join()
    assert got == [["gtk-launch", "hydra.desktop"]]


def test_asked_solo_nombres():
    f = g.install(os.path.join(tmp, "b2"))
    for bad in ("gtk-launch\n../../x.desktop", "gtk-launch\n/etc/x.desktop", "", "gtk-launch\n.x.desktop", "x.desktop", "rm\n-rf"):
        with open(os.path.join(f, g.ASK), "w") as fh:
            fh.write(bad)
        assert g.asked(f) is None, bad


def test_wrap():
    a = ["/usr/bin/flatpak", "run", "--branch=stable", g.KEY]
    assert g.wrap(a, "/s/gear", ":1") == ["/usr/bin/flatpak", "run", "--env=PATH=/s/gear:/app/bin:/usr/bin", "--env=QAM_GEAR_DISPLAY=:1", "--branch=stable", g.KEY]
    assert g.wrap(["otra"], "/s", ":0") == ["otra"]


def test_entrada_de_gear_lever():
    e = d.entry_from_desktop("/x/hydra.desktop", DESK, tmp)[0]
    assert e["source"] == "appimage" and e["key"] == "hydra"        # antes «system»; la clave no cambia (favoritas)
    p = d.launch_plan(e, which=lambda x: "/usr/bin/" + x)
    assert p["argv"] == ["/usr/bin/env", "DESKTOPINTEGRATION=1", AI, "--no-sandbox"] and p["dir"] == os.path.dirname(AI)
    assert d.appimage_of(["env", "A=1", "/usr/bin/true"]) is None and d.appimage_of(["env"]) is None and d.appimage_of([]) is None


def test_pedido_abre_por_el_camino_del_panel():
    apps = os.path.join(tmp, ".local/share/applications"); os.makedirs(apps)
    with open(os.path.join(apps, "hydra.desktop"), "w") as fh:
        fh.write(DESK)
    p = main.Plugin(); opened = []
    async def scan(force=False):
        return {"apps": [{"key": "otra"}]}       # la lista no la trae (la tapa un Flatpak con el mismo nombre)
    async def run(key):
        opened.append((key, (await p._desk_find(key))["name"])); return {"ok": True}
    p.desktop_scan, p.desktop_run = scan, run
    f = g.install(os.path.join(tmp, "b3"))
    def ask(name):
        with open(os.path.join(f, g.ASK), "w") as fh:
            fh.write("gtk-launch\n" + name + "\n" if name.endswith(".desktop") else name + "\n")
    async def go():
        assert await p._gear_step(f) is None and not opened
        ask("hydra.desktop")
        assert await p._gear_step(f) == "hydra" and opened == [("hydra", "Hydra")]
        assert g.asked(f) is None
        ask("noexiste.desktop")                  # no se entiende: se deja para el respaldo del flatpak-spawn
        assert await p._gear_step(f) is None and g.asked(f) == ["gtk-launch", "noexiste.desktop"]
        # sin integrar: Gear Lever ejecuta la ruta
        ai = os.path.join(tmp, "Suelta 1.AppImage"); open(ai, "w").close()
        ask(ai + "\n--no-sandbox")
        k = await p._gear_step(f)
        assert opened[-1][0] == k and k.startswith("ai-") and p._gear_apps[k]["exec"] == [ai, "--no-sandbox"]
        ask("/usr/bin/true")                      # no es un AppImage: no se toca
        assert await p._gear_step(f) is None
    asyncio.run(go())


for n, t in list(globals().items()):
    if n.startswith("test_"):
        t()
print("test_gear OK")
