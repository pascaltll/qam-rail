"""Ventanas que una app abre más tarde (Big Picture de Hydra, diálogos), con X de verdad y el lector real del mando. python3 tests/py/test_ventanas_nuevas.py"""
import asyncio, ctypes, importlib.util, os, shutil, subprocess, sys, tempfile, time, types
ROOT = os.environ.get("QAM_ROOT") or os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "py_modules"))
for exe in ("Xvfb", "xprop", "xwininfo"):
    if not shutil.which(exe):
        print(f"omitido: falta {exe}"); sys.exit(0)
import qam_desktop as D, qam_pad
DISP = ":97"
HY, BZ = "hydra", "io.github.kolunmi.Bazaar"


class Ventanas:
    def __init__(self):
        self.x = qam_pad.XOut(DISP, None); a = self.x.x11
        P, L, I, U = ctypes.c_void_p, ctypes.c_ulong, ctypes.c_int, ctypes.c_uint
        a.XCreateSimpleWindow.restype = L; a.XCreateSimpleWindow.argtypes = [P, L, I, I, U, U, U, L, L]
        for f in ("XMapWindow", "XUnmapWindow", "XDestroyWindow"): getattr(a, f).argtypes = [P, L]
        a.XChangeProperty.argtypes = [P, L, L, L, I, I, P, I]; a.XSetTransientForHint.argtypes = [P, L, L]

    def abre(self, clase, tam, full=False, de=None):
        a, d = self.x.x11, self.x.dpy
        w = a.XCreateSimpleWindow(d, a.XDefaultRootWindow(d), 0, 0, *tam, 0, 0, 0)
        b = (clase + "\0" + clase + "\0").encode(); buf = ctypes.create_string_buffer(b, len(b))
        a.XChangeProperty(d, w, a.XInternAtom(d, b"WM_CLASS", 0), 31, 8, 0, ctypes.cast(buf, ctypes.c_void_p), len(b))
        if de: a.XSetTransientForHint(d, w, de)
        if full: self.x.set_wm_fullscreen(w, True)
        a.XMapWindow(d, w); a.XFlush(d)
        return w

    def pon(self, nombre, vals):
        subprocess.run(["xprop", "-root", "-f", nombre, "32c", "-set", nombre, ", ".join(map(str, vals))])


def plugin(tmp):
    dk = types.ModuleType("decky")
    dk.DECKY_PLUGIN_SETTINGS_DIR = tmp; dk.DECKY_HOME = dk.DECKY_USER_HOME = tmp; dk.DECKY_PLUGIN_VERSION = "0"; dk.emit = None
    dk.logger = types.SimpleNamespace(info=lambda *a, **k: None, error=lambda *a, **k: None, warning=lambda *a, **k: None)
    sys.modules["decky"] = dk
    spec = importlib.util.spec_from_file_location("m", os.path.join(ROOT, "main.py")); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    p = m.Plugin(); p._user_env = lambda: dict(os.environ)
    async def sess(): return [], {"DISPLAY": DISP}
    async def env(): return DISP, None
    p._user_session, p._pad_env = sess, env
    p._pad = qam_pad.PadRunner(p._pad_ours, env, p._pad_log, lambda: True, touch=lambda: None)
    p._pad.window_fn, p._pad.own_pad_fn = getattr(p, "_on_windows", None), getattr(p, "_pad_is_apps", None)
    p._pad._scan = p._pad._scan_touch = lambda: None   # sin mandos ni pantallas de verdad
    return p


async def hasta(f, s=2.0):
    t = time.monotonic()
    while time.monotonic() - t < s:
        if f(): return round((time.monotonic() - t) * 1000)
        await asyncio.sleep(0.01)
    return None


async def main(tmp):
    v, p = Ventanas(), plugin(tmp); x = v.x; tag = lambda w: x.cardinals("STEAM_GAME", w)
    gh, gb = D.app_gameid(HY), D.app_gameid(BZ)
    v.pon(D.BASELAYER, [413091, 769])
    # Hydra recién abierta, con otra app detrás: su ventana se marca en cuanto aparece, no en la siguiente vuelta de 0,7 s
    b = v.abre("bazaar", (1920, 1080)); x.set_cardinal(b, "STEAM_GAME", gb); p._claims[hex(b)] = BZ; p._desk_classes[BZ] = {"bazaar"}
    v.pon("GAMESCOPE_FOCUSED_APP", [gb])
    run = asyncio.ensure_future(p._pad.run()); await hasta(lambda: p._pad._fsw is not None, 3)
    before = {hex(b)}
    t = asyncio.ensure_future(p._desk_tag(HY, [], DISP, before)); await asyncio.sleep(0.8)
    h = v.abre("hydralauncher", (1097, 617))
    ms = await hasta(lambda: tag(h) == [gh]); print("ventana nueva marcada en", ms, "ms")
    assert ms is not None and ms < 300, ms
    assert await p.desktop_shown(HY, 1) == {"ok": True}
    t.cancel()   # pasan los ~20 s de vigilancia
    v.pon("GAMESCOPE_FOCUSED_APP", [gh]); await asyncio.sleep(0.6)
    assert p._pad.is_active and not p._pad._own_pad

    # Big Picture: OTRA ventana, a pantalla completa, y la normal se esconde
    bp = v.abre("hydralauncher", (1920, 1080), full=True); x.x11.XUnmapWindow(x.dpy, h); x.flush()
    ms = await hasta(lambda: tag(bp) == [gh]); print("Big Picture marcado en", ms, "ms")
    assert ms is not None, "gamescope no la enseñaría: se vería la app de detrás"
    v.pon("GAMESCOPE_FOCUSED_WINDOW", [bp])
    assert await hasta(lambda: p._pad._own_pad) is not None, "el mando actuaría dos veces"
    assert p._pad._key_event(304, 1, "e", time.monotonic()) and p._pad._apply_acts([("button", 1, True)]) is None
    # pero la cruceta sí se manda, como flechas: Hydra lee el mando virtual de Steam con una tabla que no es la suya y la cruceta no le llega
    teclas = []; p._pad._x.key = lambda k, gap=None: teclas.append(k); raton = []; p._pad._x.button = lambda n, on: raton.append(n)
    ahora = time.monotonic()
    for code, val in ((17, 1), (17, 0), (16, -1), (16, 0)): p._pad._apply_acts(p._pad._abs_event(code, val, "e", {}, ahora))
    for code in (305, 307, 315): p._pad._apply_acts(p._pad._key_event(code, 1, "e", ahora))   # B, X y Start los lee ella
    p._pad._apply_acts(p._pad._abs_event(5, 255, "e", {5: (0, 255)}, ahora))
    assert teclas == ["Down", "Left"] and not raton, (teclas, raton)
    p._pad._abs_event(17, 1, "e", {}, ahora); time.sleep(0.6); teclas.clear(); p._pad._output_tick(time.monotonic(), ahora)
    assert teclas == ["Down"], "al mantenerla, sigue avanzando"
    p._pad._abs_event(17, 0, "e", {}, ahora); del p._pad._x.key, p._pad._x.button
    # «Atrás» con el dedo: en Big Picture es Escape (Alt+Izquierda no hace nada allí)
    k = await p._kx(); k.key = teclas.append; k.focus_within = lambda w: True; teclas.clear()
    await p._edge_back(); assert teclas == ["Escape"], teclas
    del k.key, k.focus_within
    # al salir, la ventana de siempre vuelve y el mando hace otra vez de ratón
    x.x11.XDestroyWindow(x.dpy, bp); x.x11.XMapWindow(x.dpy, h); v.pon("GAMESCOPE_FOCUSED_WINDOW", [h])
    assert await hasta(lambda: not p._pad._own_pad) is not None and tag(h) == [gh]

    # un diálogo se marca pero conserva su tamaño; un selector de archivos es de la app que se ve; una clase ajena no se toca
    dlg, fc, otra = v.abre("hydralauncher", (500, 300), de=h), v.abre("xdg-desktop-portal-gtk", (900, 600)), v.abre("steamwebhelper", (800, 600))
    assert await hasta(lambda: tag(dlg) == [gh] and tag(fc) == [gh]) is not None
    assert x.geometry(dlg) == (500, 300) and tag(otra) == []
    p._pad.stop(); await run
    print("test_ventanas_nuevas OK")


xv = subprocess.Popen(["Xvfb", DISP, "-screen", "0", "1920x1080x24"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1.2); os.environ["DISPLAY"] = DISP
    with tempfile.TemporaryDirectory() as d: asyncio.run(asyncio.wait_for(main(d), 40))
finally:
    xv.terminate()
