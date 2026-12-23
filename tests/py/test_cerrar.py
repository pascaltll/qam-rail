"""Cerrar apps: primero se les pide (WM_DELETE_WINDOW), si preguntan algo se respeta, y solo al final SIGTERM. Con X de verdad. python3 tests/py/test_cerrar.py"""
import asyncio, ctypes, importlib.util, os, shutil, subprocess, sys, tempfile, time, types
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "py_modules"))
if not shutil.which("Xvfb"):
    print("omitido: falta Xvfb"); sys.exit(0)
import qam_pad
DISP, K = ":96", "org.prueba.Notas"


class App:
    """Una app de mentira: contesta a WM_DELETE_WINDOW como se le diga (`cierra`, `pregunta`, `sorda`, `bandeja`, `doble`)."""
    def __init__(self, p, modo):
        self.p, self.modo, self.x, self.pedidos, self.viva = p, modo, qam_pad.XOut(DISP, None), 0, True
        a = self.x.x11; P, L, I, U = ctypes.c_void_p, ctypes.c_ulong, ctypes.c_int, ctypes.c_uint
        a.XCreateSimpleWindow.restype = L; a.XCreateSimpleWindow.argtypes = [P, L, I, I, U, U, U, L, L]
        for f in ("XMapWindow", "XDestroyWindow"): getattr(a, f).argtypes = [P, L]
        a.XSetWMProtocols.argtypes = [P, L, P, I]; a.XSetTransientForHint.argtypes = [P, L, L]
        a.XCheckTypedEvent.argtypes = [P, I, P]
        self.w = self.abre()

    def abre(self, de=None, tam=(1920, 1080)):
        a, d = self.x.x11, self.x.dpy
        w = a.XCreateSimpleWindow(d, a.XDefaultRootWindow(d), 0, 0, *tam, 0, 0, 0)
        at = (ctypes.c_ulong * 1)(a.XInternAtom(d, b"WM_DELETE_WINDOW", 0)); a.XSetWMProtocols(d, w, at, 1)
        if de: a.XSetTransientForHint(d, w, de)
        a.XMapWindow(d, w); a.XFlush(d); self.p._claims[hex(w)] = K
        return w

    async def corre(self):
        buf = ctypes.create_string_buffer(256)
        while self.viva:
            while self.viva and self.x.x11.XCheckTypedEvent(self.x.dpy, 33, buf):
                self.pedidos += 1
                if self.modo == "sorda": continue
                if self.modo == "pregunta": self.abre(self.w, (500, 200)); continue
                self.x.x11.XDestroyWindow(self.x.dpy, self.w)
                if self.modo == "doble": self.w, self.modo = self.abre(), "cierra"   # como Hydra: al cerrar Big Picture vuelve su ventana normal
                elif self.modo == "cierra": self.viva = False
                self.x.flush()
            await asyncio.sleep(0.01)


async def main(tmp):
    dk = types.ModuleType("decky")
    dk.DECKY_PLUGIN_SETTINGS_DIR = tmp; dk.DECKY_HOME = dk.DECKY_USER_HOME = tmp; dk.DECKY_PLUGIN_VERSION = "0"; dk.emit = None
    dk.logger = types.SimpleNamespace(info=lambda *a, **k: None, error=lambda *a, **k: None, warning=lambda *a, **k: None)
    sys.modules["decky"] = dk
    spec = importlib.util.spec_from_file_location("m", os.path.join(ROOT, "main.py")); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    p = m.Plugin(); señales = []
    async def env(): return DISP, None
    async def stop(key): señales.append("term"); return {"ok": True, "error": None}
    async def kill(key): señales.append("kill"); return {"ok": True, "error": None}
    p._pad_env, p.desktop_stop, p.desktop_kill = env, stop, kill

    async def prueba(modo, **kw):
        señales.clear(); p._claims.clear()
        a = App(p, modo)
        async def alive(key): return a.viva
        p._desk_alive = alive
        t = asyncio.ensure_future(a.corre()); t0 = time.monotonic()
        r = await p.desktop_close(K, **kw); dt = time.monotonic() - t0; a.viva = False; await t; a.x.close()
        return r, a.pedidos, list(señales), dt
    r, n, s, dt = await prueba("cierra"); assert r["ok"] and n == 1 and s == ["term"] and dt < 1.5, (r, n, s, dt)   # el SIGTERM final solo recoge lo que quede
    r, n, s, dt = await prueba("doble"); assert r["ok"] and n == 2, (r, n, s)
    r, n, s, dt = await prueba("pregunta"); assert r == {"ok": False, "state": "pregunta", "error": None} and s == [] and dt < 1.5, (r, s, dt)
    r, n, s, dt = await prueba("sorda"); assert r["state"] == "sigue" and s == [] and dt < 5, (r, s, dt)
    r, n, s, dt = await prueba("bandeja"); assert r["ok"] and s == ["term"], (r, s)
    r, n, s, dt = await prueba("sorda", force=True); assert r["ok"] and n == 0 and s == ["kill"]
    print("test_cerrar OK")


xv = subprocess.Popen(["Xvfb", DISP, "-screen", "0", "1920x1080x24"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1.2); os.environ["DISPLAY"] = DISP
    with tempfile.TemporaryDirectory() as d: asyncio.run(asyncio.wait_for(main(d), 40))
finally:
    xv.terminate()
