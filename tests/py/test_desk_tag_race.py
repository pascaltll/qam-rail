"""Carreras del marcado de ventanas (`Plugin._desk_tag`/`_desk_reshow`) con un Xvfb de verdad y apps falsas (ventanas con WM_CLASS).
Antes de dev.127, abrir dos apps casi a la vez dejaba ventanas con el STEAM_GAME de la otra y la capa base saltaba entre ellas.
python3 tests/py/test_desk_tag_race.py   (se omite sin Xvfb/xprop/xwininfo)"""
import asyncio, ctypes, os, shutil, subprocess, sys, tempfile, time, types
ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "py_modules"))
for exe in ("Xvfb", "xprop", "xwininfo"):
    if not shutil.which(exe):
        print(f"omitido: falta {exe}"); sys.exit(0)
import qam_pad, qam_desktop as D

if os.environ.get("QAM_RACE_MUTANTE"):   # autocomprobación: sin las protecciones de dev.127 la prueba TIENE que fallar
    D.belongs_elsewhere = lambda *a, **k: False
    D.foreign_tag = lambda *a, **k: False

DISP = ":96"
FF, ED, ST, OWN = "org.mozilla.firefox", "com.microsoft.Edge", "com.stremio.Stremio", "qam.forgeinator"
G = {k: D.app_gameid(k) for k in (FF, ED, ST, OWN)}


class Fake:
    """Ventanas falsas en el Xvfb: abrir(clases) crea una ventana de 1920x1080 con WM_CLASS."""
    def __init__(self):
        os.environ["DISPLAY"] = DISP
        self.x = qam_pad.XOut(DISP, None)
        x11 = self.x.x11
        P, L, I, U = ctypes.c_void_p, ctypes.c_ulong, ctypes.c_int, ctypes.c_uint
        x11.XCreateSimpleWindow.restype = L
        x11.XCreateSimpleWindow.argtypes = [P, L, I, I, U, U, U, L, L]
        x11.XMapWindow.argtypes = [P, L]
        x11.XDestroyWindow.argtypes = [P, L]
        x11.XChangeProperty.argtypes = [P, L, L, L, I, I, P, I]
        self.wins = []

    def open(self, classes, size=(1920, 1080)):
        x11, dpy = self.x.x11, self.x.dpy
        w = x11.XCreateSimpleWindow(dpy, x11.XDefaultRootWindow(dpy), 0, 0, size[0], size[1], 0, 0, 0)
        data = b"\0".join(c.encode() for c in classes) + b"\0"
        buf = ctypes.create_string_buffer(data, len(data))
        x11.XChangeProperty(dpy, w, x11.XInternAtom(dpy, b"WM_CLASS", 0), 31, 8, 0, ctypes.cast(buf, ctypes.c_void_p), len(data))
        x11.XMapWindow(dpy, w)
        x11.XFlush(dpy)
        self.wins.append(w)
        return w

    def clear(self):
        for w in self.wins:
            self.x.x11.XDestroyWindow(self.x.dpy, w)
        self.x.x11.XFlush(self.x.dpy)
        self.wins = []

    def tag(self, w):
        out = subprocess.run(["xprop", "-id", hex(w), "STEAM_GAME"], capture_output=True, text=True).stdout
        return D.parse_steam_game(out)

    def base(self):
        out = subprocess.run(["xprop", "-root", D.BASELAYER], capture_output=True, text=True).stdout
        return D.parse_baselayer(out)

    def set_base(self, vals):
        subprocess.run(["xprop", "-root", "-f", D.BASELAYER, "32c", "-set", D.BASELAYER, ", ".join(map(str, vals))])


def load(tmp, pins):
    dk = types.ModuleType("decky")
    dk.DECKY_PLUGIN_SETTINGS_DIR = os.path.join(tmp, "settings"); os.makedirs(dk.DECKY_PLUGIN_SETTINGS_DIR, exist_ok=True)
    dk.DECKY_HOME = os.path.join(tmp, "homebrew"); dk.DECKY_USER_HOME = tmp; dk.DECKY_PLUGIN_VERSION = "0.0.0"
    dk.logger = types.SimpleNamespace(info=lambda *a, **k: None, error=lambda *a, **k: None, warning=lambda *a, **k: None)
    sys.modules["decky"] = dk
    import importlib.util
    spec = importlib.util.spec_from_file_location("qam_main_race", os.path.join(ROOT, "main.py"))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    p = mod.Plugin()
    p._user_env = lambda: dict(os.environ)
    async def sess(): return [], {"DISPLAY": DISP}
    p._user_session = sess
    async def noop(*a, **k): return None
    p._auto_fs = noop
    p._fit_window = lambda *a, **k: noop()
    p._desk_pins = lambda: list(pins)
    return p


async def watch_base(fake, stop, samples):
    while not stop.is_set():
        b = fake.base()
        if not samples or samples[-1] != (b[0] if b else None):
            samples.append(b[0] if b else None)
        await asyncio.sleep(0.02)


async def scenario(fake, tmp, taggers, spawn, pins=(FF, ED, ST, OWN)):
    """taggers: [(clave, ticks de retraso)] — vigilantes ya vivos; spawn: [(ticks, clases)] — ventanas que aparecen."""
    fake.clear(); fake.set_base([413091, 769])
    p = load(tmp, pins)
    real = asyncio.sleep
    async def fast(dt, *a, **k): return await real(dt / 25)
    asyncio.sleep = fast
    stop, samples, made = asyncio.Event(), [], []
    try:
        w = asyncio.ensure_future(watch_base(fake, stop, samples))
        before = set()
        tasks = [asyncio.ensure_future(p._desk_tag(k, [], DISP, before)) for k in taggers]
        for ticks, classes in spawn:
            await real(ticks * 0.7 / 25)
            made.append((fake.open(classes), classes))
        await asyncio.gather(*tasks)
        stop.set(); await w
    finally:
        asyncio.sleep = real
    return p, made, samples


async def main(tmp):
    fake = Fake()
    ff_cls, ed_cls, ed_crx, st_cls = ["Navigator", "firefox"], ["microsoft-edge", "Microsoft-edge"], ["crx__abc", "Microsoft-edge"], ["stremio", "Stremio"]

    # 1. Firefox y Edge abiertos casi a la vez: cada ventana con su dueño y la capa base sin saltos
    p, made, base = await scenario(fake, tmp, [FF, ED], [(2, ff_cls), (3, ed_cls), (3, ed_crx), (3, ed_crx), (4, ed_crx)])
    want = [G[FF], G[ED], G[ED], G[ED], G[ED]]
    got = [fake.tag(w) for w, _c in made]
    assert got == want, f"1: dueños {got} ≠ {want}"
    assert len([b for b in base if b is not None]) <= 4 and base[-1] == G[ED], f"1: la capa base salta o acaba mal: {base}"

    # 2. Stremio abierto con el vigilante de Firefox aún vivo
    p, made, base = await scenario(fake, tmp, [FF, ST], [(2, ff_cls), (4, st_cls)])
    assert [fake.tag(w) for w, _c in made] == [G[FF], G[ST]], "2: dueños"
    assert base[-1] == G[ST] and len(base) <= 4, f"2: la capa base debe acabar en Stremio sin saltos: {base}"

    # 3. una ventana que ya es de otra app no se toca aunque la clase encaje (clase conocida «contaminada»)
    fake.clear()
    pre = fake.open(ff_cls)
    subprocess.run(["xprop", "-id", hex(pre), "-f", "STEAM_GAME", "32c", "-set", "STEAM_GAME", str(G[FF])])
    p = load(tmp, (FF, ED)); p._desk_classes.setdefault(ED, set()).update(ff_cls)   # el estado que dejó el fallo de dev.126
    async def fast(dt, *a, **k): return await real_sleep(dt / 25)
    real_sleep = asyncio.sleep; asyncio.sleep = fast
    try:
        await p._desk_tag(ED, [], DISP, set())
    finally:
        asyncio.sleep = real_sleep
    assert fake.tag(pre) == G[FF], "3: se llevó la ventana de Firefox"

    # 4. una app de clase desconocida la reclama el vigilante de la última app abierta, no el de Firefox (que sigue vivo)
    p, made, base = await scenario(fake, tmp, [FF, OWN], [(2, ff_cls), (4, ["forgeinator", "Forgeinator"])], pins=(FF, ED, ST))
    got = [fake.tag(w) for w, _c in made]
    assert got == [G[FF], G[OWN]], f"4: {got}"

    # 5. «volver a mostrar» una app con la ventana ya marcada por otra: no se la lleva
    fake.clear(); fake.set_base([413091, 769])
    ew, fw = fake.open(ed_cls), fake.open(ff_cls)
    subprocess.run(["xprop", "-id", hex(fw), "-f", "STEAM_GAME", "32c", "-set", "STEAM_GAME", str(G[FF])])
    p = load(tmp, (FF, ED))
    n = await p._desk_reshow(ED, [], DISP)
    assert fake.tag(fw) == G[FF] and fake.tag(ew) == G[ED] and n == 1, f"5: n={n} ff={fake.tag(fw)} ed={fake.tag(ew)}"
    print("ok test_desk_tag_race")
    fake.clear(); fake.x.close()


xv = subprocess.Popen(["Xvfb", DISP, "-screen", "0", "1920x1080x24"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1.2)
    with tempfile.TemporaryDirectory() as t:
        asyncio.run(main(t))
finally:
    xv.terminate()
