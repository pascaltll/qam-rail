"""Indicador de los gestos de borde (dev.126): una «gota» que se estira desde el borde siguiendo al dedo, como en HyperOS, antes de que cambie la ventana.
Dos partes: (1) puras (`profile`, `render`: forma y píxeles BGRA premultiplicados) y (2) `EdgeFx`, que pinta ese dibujo en una ventana X propia
(override-redirect, visual de 32 bits con transparencia, STEAM_GAME de la app de delante para que gamescope la dibuje). Sin confirmar en gamescope:
que respete la transparencia por píxel (si no, se vería un rectángulo)."""
from __future__ import annotations

import ctypes
from bisect import bisect_right

MAXD = 110        # profundidad máxima de la gota al llegar el dedo a `min_dist` (px)
SPAN = 260        # mitad del largo de la ventana a lo largo del borde (px)
ALPHA = 232
BASE = (26, 159, 255)      # acento
COMMIT = (150, 214, 255)   # al confirmar el gesto (pasa de `commit`)


def profile(n: int, center: float, depth: float, spread: float | None = None) -> list:
    """Profundidad (px) de la gota en cada posición a lo largo del borde: una campana suave centrada en el dedo que se ensancha al tirar."""
    sp = spread if spread is not None else 56 + depth * 1.25
    out = []
    for i in range(n):
        t = (i - center) / sp
        out.append(round(depth * (1 - t * t) ** 2) if abs(t) < 1 else 0)
    return out


def _px(color: tuple, a: int) -> bytes:
    """Un píxel BGRA con el alfa premultiplicado (lo que esperan las ventanas ARGB)."""
    return bytes((color[2] * a // 255, color[1] * a // 255, color[0] * a // 255, a))


def render(edge: str, prof: list, thick: int, color: tuple = BASE) -> bytes:
    """Imagen BGRA de la gota. left/right: ventana de `thick` px de ancho y len(prof) de alto; top/bottom: len(prof) de ancho y `thick` de alto.
    El píxel del borde de la gota lleva medio alfa (un poco de suavizado)."""
    solid, half, clear = _px(color, ALPHA), _px(color, ALPHA // 2), b"\0\0\0\0"
    rows = []
    if edge in ("left", "right"):
        for d in prof:
            d = min(d, thick)
            body = solid * max(0, d - 1) + (half if d > 0 else b"") + clear * (thick - d)
            rows.append(body if edge == "left" else _mirror(body))
        return b"".join(rows)
    n = len(prof)
    c = max(range(n), key=lambda i: prof[i]) if n else 0
    left = prof[:c + 1]                      # no decreciente
    right_neg = [-v for v in prof[c:]]       # no decreciente
    for y in range(thick):
        yy = y if edge == "top" else thick - 1 - y
        lo = bisect_right(left, yy)
        hi = c + len(right_neg) - bisect_right(right_neg, -yy) if prof and prof[c] > yy else lo
        if not prof or prof[c] <= yy or lo > hi:
            rows.append(clear * n)
        else:
            rows.append(clear * lo + solid * (hi - lo + 1) + clear * (n - hi - 1))
    return b"".join(rows)


def _mirror(row: bytes) -> bytes:
    return b"".join(row[i:i + 4] for i in range(len(row) - 4, -1, -4))


def geometry(edge: str, along: float, screen: tuple) -> tuple:
    """(x, y, ancho, alto, posición del dedo dentro de la ventana a lo largo del borde) de la ventana de la gota."""
    sw, sh = screen
    thick = MAXD + 4
    if edge in ("left", "right"):
        y0 = int(min(max(along - SPAN, 0), max(0, sh - 2 * SPAN)))
        return (0 if edge == "left" else sw - thick, y0, thick, min(2 * SPAN, sh), along - y0)
    x0 = int(min(max(along - SPAN, 0), max(0, sw - 2 * SPAN)))
    return (x0, 0 if edge == "top" else sh - thick, min(2 * SPAN, sw), thick, along - x0)


class _SetAttrs(ctypes.Structure):
    _fields_ = [("background_pixmap", ctypes.c_ulong), ("background_pixel", ctypes.c_ulong), ("border_pixmap", ctypes.c_ulong), ("border_pixel", ctypes.c_ulong),
                ("bit_gravity", ctypes.c_int), ("win_gravity", ctypes.c_int), ("backing_store", ctypes.c_int), ("backing_planes", ctypes.c_ulong),
                ("backing_pixel", ctypes.c_ulong), ("save_under", ctypes.c_int), ("event_mask", ctypes.c_long), ("do_not_propagate_mask", ctypes.c_long),
                ("override_redirect", ctypes.c_int), ("colormap", ctypes.c_ulong), ("cursor", ctypes.c_ulong)]


class _VisInfo(ctypes.Structure):
    _fields_ = [("visual", ctypes.c_void_p), ("visualid", ctypes.c_ulong), ("screen", ctypes.c_int), ("depth", ctypes.c_int), ("klass", ctypes.c_int),
                ("red_mask", ctypes.c_ulong), ("green_mask", ctypes.c_ulong), ("blue_mask", ctypes.c_ulong), ("colormap_size", ctypes.c_int), ("bits_per_rgb", ctypes.c_int)]


class EdgeFx:
    """Gota animada. Uso: `begin(edge, along, gid)` al empezar el gesto, `update(frac, along)` mientras arrastra, `commit()` al pasar el umbral,
    `release()` al soltar o cancelar (se encoge sola) y `tick(now)` en cada fotograma. Nunca lanza: si algo falla se apaga y lo dice una vez en `log`."""

    def __init__(self, x, log=lambda s: None):
        self.x, self.log = x, log
        self.ok: bool | None = None          # None = sin probar
        self.win = None                      # (id, imagen, buffer, ancho, alto, gc) de la ventana del borde en uso
        self.wins: dict = {}                 # borde → ventana ya creada (se reutilizan; ocultas cuando no se usan)
        self.edge = None
        self.target = 0.0                    # profundidad a la que va
        self.depth = 0.0
        self.along = 0.0
        self.color = BASE
        self.gid = None
        self.last_t = 0.0
        self.dirty = False
        self.releasing = False

    # --- estado (puro, sin X)
    def begin(self, edge: str, along: float, gid) -> None:
        if self.edge not in (None, edge):
            self._hide()
        self.edge, self.along, self.gid = edge, along, gid
        self.target = self.depth = 0.0
        self.color, self.releasing, self.dirty = BASE, False, True

    def update(self, frac: float, along: float) -> None:
        if self.edge is None or self.releasing:
            return
        self.target = MAXD * min(1.0, max(0.0, frac))
        self.along = along
        self.dirty = True

    def commit(self) -> None:
        if self.edge is not None and not self.releasing:
            self.color, self.dirty = COMMIT, True

    def release(self) -> None:
        if self.edge is not None:
            self.releasing, self.target = True, 0.0

    def tick(self, now: float) -> bool:
        """Un fotograma: acerca la profundidad al objetivo (la gota «sigue» al dedo con un poco de inercia) y repinta si cambió. True si sigue viva."""
        if self.edge is None:
            return False
        dt = min(0.05, max(0.0, now - self.last_t)) if self.last_t else 0.016
        self.last_t = now
        k = 1 - pow(0.0005 if self.releasing else 0.00002, dt)   # releasing: ~110 ms; siguiendo: ~50 ms
        nd = self.depth + (self.target - self.depth) * k
        if abs(nd - self.target) < 0.8:
            nd = self.target
        if nd != self.depth:
            self.depth, self.dirty = nd, True
        if self.releasing and self.depth <= 0.5:
            self._hide()
            self.edge, self.last_t = None, 0.0
            return False
        if self.dirty and self.depth >= 1:
            self._paint()
            self.dirty = False
        return True

    def stop(self) -> None:
        """Fuera de golpe (sin animación)."""
        self._hide()
        self.edge, self.depth, self.target, self.last_t, self.releasing = None, 0.0, 0.0, 0.0, False

    # --- X
    def _setup(self) -> bool:
        if self.ok is not None:
            return self.ok
        self.ok = False
        try:
            x = self.x
            x11 = x.x11
            P, U, L, I = ctypes.c_void_p, ctypes.c_uint, ctypes.c_ulong, ctypes.c_int
            x11.XMatchVisualInfo.argtypes = [P, I, I, I, ctypes.POINTER(_VisInfo)]
            x11.XCreateColormap.restype, x11.XCreateColormap.argtypes = L, [P, L, P, I]
            x11.XCreateWindow.restype = L
            x11.XCreateWindow.argtypes = [P, L, I, I, U, U, U, I, U, P, L, ctypes.POINTER(_SetAttrs)]
            x11.XCreateGC.restype, x11.XCreateGC.argtypes = P, [P, L, L, P]
            x11.XCreateImage.restype = P
            x11.XCreateImage.argtypes = [P, P, U, I, I, P, U, U, I, I]
            x11.XPutImage.argtypes = [P, L, P, P, I, I, I, I, U, U]
            x11.XMoveResizeWindow.argtypes = [P, L, I, I, U, U]
            x11.XMapRaised.argtypes = [P, L]
            x11.XUnmapWindow.argtypes = [P, L]
            x11.XDestroyWindow.argtypes = [P, L]
            vi = _VisInfo()
            scr = x11.XDefaultScreen(x.dpy)
            if not x11.XMatchVisualInfo(x.dpy, scr, 32, 4, ctypes.byref(vi)):   # 4 = TrueColor
                self.log("indicador de borde: sin visual de 32 bits; desactivado")
                return False
            self._vi, self._scr = vi, scr
            self.ok = True
        except Exception as e:  # noqa: BLE001
            self.log(f"indicador de borde: no se pudo preparar ({e!r}); desactivado")
        return self.ok

    def _window(self, edge: str):
        w = self.wins.get(edge)
        if w:
            return w
        x, x11 = self.x, self.x.x11
        sw, sh = x.screen_size()
        gx, gy, ww, hh, _c = geometry(edge, SPAN, (sw, sh))
        root = x11.XDefaultRootWindow(x.dpy)
        cm = x11.XCreateColormap(x.dpy, root, self._vi.visual, 0)
        at = _SetAttrs()
        at.override_redirect, at.colormap, at.border_pixel, at.background_pixmap = 1, cm, 0, 0
        win = x11.XCreateWindow(x.dpy, root, gx, gy, ww, hh, 0, 32, 1, self._vi.visual, (1 << 0) | (1 << 3) | (1 << 9) | (1 << 13), ctypes.byref(at))
        if not win:
            raise OSError("XCreateWindow devolvió 0")
        gc = x11.XCreateGC(x.dpy, win, 0, None)
        buf = ctypes.create_string_buffer(ww * hh * 4)
        img = x11.XCreateImage(x.dpy, self._vi.visual, 32, 2, 0, ctypes.cast(buf, ctypes.c_void_p), ww, hh, 32, 0)   # 2 = ZPixmap
        if not img:
            raise OSError("XCreateImage devolvió 0")
        self.wins[edge] = w = {"id": win, "gc": gc, "buf": buf, "img": img, "w": ww, "h": hh, "mapped": False, "tag": None}
        return w

    def _paint(self) -> None:
        if not self._setup():
            return
        try:
            x, x11 = self.x, self.x.x11
            sw, sh = x.screen_size()
            w = self._window(self.edge)
            gx, gy, ww, hh, c = geometry(self.edge, self.along, (sw, sh))
            n = hh if self.edge in ("left", "right") else ww
            data = render(self.edge, profile(n, c, self.depth), MAXD + 4, self.color)
            if len(data) != len(w["buf"]):
                return
            ctypes.memmove(w["buf"], data, len(data))
            x11.XMoveResizeWindow(x.dpy, w["id"], gx, gy, ww, hh)
            if w["tag"] != self.gid and self.gid is not None:
                x.set_cardinal(w["id"], "STEAM_GAME", self.gid)
                w["tag"] = self.gid
            if not w["mapped"]:
                x11.XMapRaised(x.dpy, w["id"])
                w["mapped"] = True
            x11.XPutImage(x.dpy, w["id"], w["gc"], w["img"], 0, 0, 0, 0, ww, hh)
            x11.XFlush(x.dpy)
        except Exception as e:  # noqa: BLE001
            self.ok = False
            self.log(f"indicador de borde: error al pintar ({e!r}); desactivado")
            self._hide()

    def _hide(self) -> None:
        for w in self.wins.values():
            if w["mapped"]:
                try:
                    self.x.x11.XUnmapWindow(self.x.dpy, w["id"])
                    self.x.x11.XFlush(self.x.dpy)
                except Exception:  # noqa: BLE001
                    pass
                w["mapped"] = False

    def close(self) -> None:
        self._hide()
        for w in self.wins.values():
            try:
                self.x.x11.XDestroyWindow(self.x.dpy, w["id"])
            except Exception:  # noqa: BLE001
                pass
        self.wins.clear()
