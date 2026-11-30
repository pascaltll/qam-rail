"""Pantalla completa automática: parser y decisión puros + integración con Xvfb (si está). python3 tests/py/test_fswatch.py"""
import ctypes, ctypes.util, os, shutil, struct, subprocess, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_fswatch as f

# --- puro: un ClientMessage de 32 bits se lee entero
raw = struct.pack(f._FMT, 33, 0, 1, 0, 0x4000016, 300, 32, 1, 400, 0, 1, 0).ljust(192, b"\0")
assert f.parse_client_message(raw) == (0x4000016, 300, 1, 400, 0), f.parse_client_message(raw)
assert f.parse_client_message(struct.pack(f._FMT, 12, 0, 0, 0, 1, 2, 32, 0, 0, 0, 0, 0)) is None    # no es ClientMessage
assert f.parse_client_message(struct.pack(f._FMT, 33, 0, 0, 0, 1, 2, 8, 0, 0, 0, 0, 0)) is None     # formato 8: no es de estado de ventana
assert f.parse_client_message(b"x") is None

WS, FS = 300, 400
msg = lambda act, a1=FS, a2=0, mt=WS: (1, mt, act, a1, a2)
assert f.wants_fullscreen(msg(1), WS, FS, False) is True
assert f.wants_fullscreen(msg(0), WS, FS, True) is False
assert f.wants_fullscreen(msg(2), WS, FS, False) is True and f.wants_fullscreen(msg(2), WS, FS, True) is False   # alternar
assert f.wants_fullscreen(msg(1, a1=999), WS, FS, False) is None          # otro estado (maximizar…)
assert f.wants_fullscreen(msg(1, a1=999, a2=FS), WS, FS, False) is True    # el átomo puede ir en el segundo hueco
assert f.wants_fullscreen(msg(1, mt=7), WS, FS, False) is None            # otro tipo de mensaje
assert f.wants_fullscreen(None, WS, FS, False) is None and f.wants_fullscreen(msg(9), WS, FS, False) is None
# --- menús emergentes (dev.115): MapNotify de una ventana override-redirect y a qué app se le asigna
mp = lambda win, orr: struct.pack(f._FMT_MAP, 19, 0, 0, 0, 1, win, orr).ljust(192, b"\0")
assert f.parse_map_notify(mp(0x3400280, 1)) == (0x3400280, True)
assert f.parse_map_notify(mp(0x3400281, 0)) == (0x3400281, False)
assert f.parse_map_notify(raw) is None and f.parse_map_notify(b"x") is None      # un ClientMessage no es MapNotify
OURS = {1265881686}
assert f.popup_target(1265881686, OURS, []) == 1265881686       # app nuestra delante, menú sin STEAM_GAME: se le pone el suyo
assert f.popup_target(1265881686, OURS, [1265881686]) is None   # ya lo tiene
assert f.popup_target(769, OURS, []) is None                    # delante está Steam (panel abierto): no se toca
assert f.popup_target(None, OURS, []) is None and f.popup_target(5, set(), []) is None
print("ok puro")

# --- integración: Xvfb, un cliente manda la petición a la raíz, FsWatch la ve y XOut le pone el estado
if not shutil.which("Xvfb"):
    print("sin Xvfb: integración omitida"); sys.exit(0)
import qam_pad as q
D = ":97"
xv = subprocess.Popen(["Xvfb", D, "-screen", "0", "800x600x24"], stderr=subprocess.DEVNULL)
try:
    time.sleep(1.0)
    os.environ["DISPLAY"] = D
    x11 = ctypes.CDLL(ctypes.util.find_library("X11") or "libX11.so.6")
    vp, cl, ci = ctypes.c_void_p, ctypes.c_ulong, ctypes.c_int
    x11.XOpenDisplay.restype, x11.XOpenDisplay.argtypes = vp, [ctypes.c_char_p]
    x11.XDefaultRootWindow.restype, x11.XDefaultRootWindow.argtypes = cl, [vp]
    x11.XCreateSimpleWindow.restype = cl
    x11.XCreateSimpleWindow.argtypes = [vp, cl, ci, ci, ctypes.c_uint, ctypes.c_uint, ctypes.c_uint, cl, cl]
    x11.XInternAtom.restype, x11.XInternAtom.argtypes = cl, [vp, ctypes.c_char_p, ci]
    x11.XSendEvent.argtypes = [vp, cl, ci, ctypes.c_long, ctypes.c_char_p]
    x11.XMapWindow.argtypes = [vp, cl]
    x11.XFlush.argtypes = [vp]
    dpy = x11.XOpenDisplay(D.encode())
    root = x11.XDefaultRootWindow(dpy)
    win = x11.XCreateSimpleWindow(dpy, root, 0, 0, 200, 100, 0, 0, 0)
    x11.XMapWindow(dpy, win); x11.XFlush(dpy)
    watch = f.FsWatch(D, None)
    xo = q.XOut(D, None)
    ev = struct.pack(f._FMT, 33, 0, 1, 0, win, watch.wm_state, 32, 1, watch.fullscreen, 0, 1, 0).ljust(192, b"\0")
    x11.XSendEvent(dpy, root, 0, (1 << 20) | (1 << 19), ev); x11.XFlush(dpy)   # SubstructureRedirect | SubstructureNotify, como hace un navegador
    got = []
    for _ in range(40):
        got += watch.poll()
        if got: break
        time.sleep(0.05)
    assert got, "FsWatch no recibió la petición"
    want = f.wants_fullscreen(got[0], watch.wm_state, watch.fullscreen, "_NET_WM_STATE_FULLSCREEN" in xo.wm_state(win))
    assert want is True and got[0][0] == win
    assert xo.set_wm_fullscreen(win, True)
    assert "_NET_WM_STATE_FULLSCREEN" in xo.wm_state(win)
    xo.set_wm_fullscreen(win, False)
    assert "_NET_WM_STATE_FULLSCREEN" not in xo.wm_state(win)
    # un menú (override-redirect) que se abre DESPUÉS: FsWatch lo avisa y XOut le puede poner STEAM_GAME
    x11.XChangeWindowAttributes.argtypes = [vp, cl, ctypes.c_ulong, ctypes.c_void_p]
    class _SetAttr(ctypes.Structure):
        _fields_ = [("bgpm", cl), ("bgpx", cl), ("bdpm", cl), ("bdpx", cl), ("bitg", ci), ("wing", ci), ("bs", ci), ("bpl", cl), ("bpx", cl), ("su", ci),
                    ("em", ctypes.c_long), ("dnp", ctypes.c_long), ("orr", ci), ("cmap", cl), ("cur", cl)]
    watch.take_mapped()
    menu = x11.XCreateSimpleWindow(dpy, root, 10, 10, 120, 80, 0, 0, 0)
    sa = _SetAttr(); sa.orr = 1
    x11.XChangeWindowAttributes(dpy, menu, 1 << 9, ctypes.byref(sa))   # CWOverrideRedirect
    x11.XMapWindow(dpy, menu); x11.XFlush(dpy)
    seen = []
    for _ in range(40):
        watch.poll(); seen += watch.take_mapped()
        if menu in seen: break
        time.sleep(0.05)
    assert menu in seen, f"no avisó del menú: {seen}"
    assert xo.cardinals("STEAM_GAME", menu) == []
    assert xo.set_cardinal(menu, "STEAM_GAME", 1265881686)
    assert xo.cardinals("STEAM_GAME", menu) == [1265881686]
    watch.close()
    print("ok test_fswatch (integración con Xvfb)")
finally:
    xv.terminate()
