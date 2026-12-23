"""Pantalla completa de los navegadores bajo gamescope: el navegador (F11, botón ⛶ del vídeo) PIDE la pantalla completa mandando a la raíz de X un
mensaje `_NET_WM_STATE`, y con gamescope nadie lo contesta (así que no pasa nada). Aquí se escucha esa petición y se le pone a la ventana el estado
`_NET_WM_STATE_FULLSCREEN` (lo que haría un gestor de ventanas); la autoprueba vio que así sí entra. Las funciones puras se prueban sin X."""
import ctypes
import ctypes.util
import re
import struct

CLIENT_MESSAGE = 33
MAP_NOTIFY = 19
SUBSTRUCTURE_NOTIFY = 1 << 19
# XClientMessageEvent en 64 bits: type(i) serial(L) send_event(i) display(P) window(L) message_type(L) format(i) data(l×5), con el relleno de alineación a 8 bytes
_FMT = "<i4xQi4xQQQi4x5q"
EVENT_SIZE = 192
# XMapEvent: type serial send_event display event window override_redirect
_FMT_MAP = "<i4xQi4xQQQi"


def parse_client_message(buf: bytes):
    """Un XEvent crudo → (ventana, tipo de mensaje, acción, átomo1, átomo2) si es un ClientMessage de formato 32; si no, None."""
    if len(buf) < struct.calcsize(_FMT):
        return None
    t, _serial, _send, _dpy, win, mtype, fmt, a, b1, b2, _c, _d = struct.unpack_from(_FMT, buf)
    if t != CLIENT_MESSAGE or fmt != 32:
        return None
    return win, mtype, a, b1, b2


def parse_map_notify(buf: bytes):
    """Un XEvent crudo → (ventana, override_redirect) si es un MapNotify; si no, None. Los menús y listas emergentes son override-redirect."""
    if len(buf) < struct.calcsize(_FMT_MAP):
        return None
    t, _serial, _send, _dpy, _event, win, orr = struct.unpack_from(_FMT_MAP, buf)
    return (win, bool(orr)) if t == MAP_NOTIFY else None


def popup_target(focused, ours: set, current: list):
    """Número de app que debe llevar un menú emergente recién abierto: el de la app nuestra que gamescope muestra ahora, si el menú aún no
    tiene `STEAM_GAME` (`current`). gamescope solo dibuja ventanas con esa propiedad; el etiquetado de una app dura ~20 s tras abrirla,
    así que los menús posteriores (☰ de Firefox, listas) se creaban y pintaban pero no se veían. None = no tocar."""
    if focused is None or focused not in ours or current:
        return None
    return focused


HELPER_RE = re.compile(r"xdg-desktop-portal|polkit|kdeconnect", re.I)   # ventanas de ayuda que abre otro proceso para la app que se ve


def window_key(classes: list, known: dict, last, front, foreign) -> str | None:
    """¿De qué app nuestra es una ventana corriente recién abierta, pasado el rato en que se vigila la app? La que ya tuvo ventanas de esa clase
    (`known`: clave → clases). Si hay varias, la última abierta. Un selector de archivos o un permiso es de la app que se ve (`front`).
    `foreign(clases, clave)`: la clase es de otra app conocida."""
    cls = {c for c in classes if c}
    if not cls:
        return None
    mine = [k for k, v in known.items() if cls & set(v) and not str(k).startswith("qam:") and not foreign(classes, k)]
    if mine:
        return last if last in mine else mine[0] if len(mine) == 1 else None
    return front if front and any(HELPER_RE.search(c) for c in cls) else None


def wants_fullscreen(msg, wm_state: int, fullscreen: int, currently: bool):
    """¿Qué pide el mensaje respecto a la pantalla completa? True (poner), False (quitar) o None (no va con ella).
    Acciones EWMH: 0 quitar, 1 poner, 2 alternar."""
    if msg is None:
        return None
    _win, mtype, action, a1, a2 = msg
    if mtype != wm_state or fullscreen not in (a1 & 0xFFFFFFFF, a2 & 0xFFFFFFFF):
        return None
    if action == 1:
        return True
    if action == 0:
        return False
    if action == 2:
        return not currently
    return None


class FsWatch:
    """Conexión propia a X que solo escucha los mensajes de estado de ventana de la raíz. Lanza OSError si no puede abrir la pantalla."""

    def __init__(self, display: str, xauth: str | None):
        import os
        if xauth:
            os.environ["XAUTHORITY"] = xauth
        x11 = ctypes.CDLL(ctypes.util.find_library("X11") or "libX11.so.6")
        vp, ci, cl = ctypes.c_void_p, ctypes.c_int, ctypes.c_ulong
        x11.XOpenDisplay.restype, x11.XOpenDisplay.argtypes = vp, [ctypes.c_char_p]
        x11.XDefaultRootWindow.restype, x11.XDefaultRootWindow.argtypes = cl, [vp]
        x11.XSelectInput.argtypes = [vp, cl, ctypes.c_long]
        x11.XPending.restype, x11.XPending.argtypes = ci, [vp]
        x11.XNextEvent.argtypes = [vp, ctypes.c_char_p]
        x11.XInternAtom.restype, x11.XInternAtom.argtypes = cl, [vp, ctypes.c_char_p, ci]
        x11.XCloseDisplay.argtypes = [vp]
        x11.XGetAtomName.restype, x11.XGetAtomName.argtypes = ctypes.c_void_p, [vp, cl]
        x11.XFree.argtypes = [vp]
        self.x11 = x11
        self.dpy = x11.XOpenDisplay(display.encode() if isinstance(display, str) else display)
        if not self.dpy:
            raise OSError(f"no se pudo abrir la pantalla {display}")
        root = x11.XDefaultRootWindow(self.dpy)
        x11.XSelectInput(self.dpy, root, SUBSTRUCTURE_NOTIFY)
        self._normal: list = []   # ventanas corrientes (diálogos, la de Big Picture de Hydra…) mapeadas desde la última vez
        self._mapped: list = []   # ventanas override-redirect que se han mapeado desde la última vez que se pidieron
        self.wm_state = x11.XInternAtom(self.dpy, b"_NET_WM_STATE", 0)
        self.fullscreen = x11.XInternAtom(self.dpy, b"_NET_WM_STATE_FULLSCREEN", 0)

    def poll(self, max_events: int = 64) -> list:
        """Mensajes de ClientMessage pendientes (sin bloquear): [(ventana, tipo, acción, átomo1, átomo2)]."""
        out = []
        buf = ctypes.create_string_buffer(EVENT_SIZE)
        n = 0
        while n < max_events and self.x11.XPending(self.dpy) > 0:
            self.x11.XNextEvent(self.dpy, buf)
            n += 1
            m = parse_client_message(buf.raw)
            if m is not None:
                out.append(m)
                continue
            mp = parse_map_notify(buf.raw)
            if mp is not None:
                (self._mapped if mp[1] else self._normal).append(mp[0])
        return out

    def take_mapped(self) -> list:
        """Ventanas override-redirect (menús, listas, tooltips) mapeadas desde la última llamada; las entrega una sola vez."""
        out, self._mapped = self._mapped, []
        return out

    def take_normal(self) -> list:
        """Ventanas corrientes mapeadas desde la última llamada; las entrega una sola vez."""
        out, self._normal = self._normal, []
        return out

    def atom_name(self, atom: int) -> str:
        """Nombre de un átomo (para anotar qué manda el navegador); «#número» si no se puede leer."""
        try:
            p = self.x11.XGetAtomName(self.dpy, int(atom) & 0xFFFFFFFF)
            if not p:
                return f"#{atom}"
            name = ctypes.string_at(p).decode("latin-1")
            self.x11.XFree(p)
            return name
        except Exception:  # noqa: BLE001
            return f"#{atom}"

    def close(self) -> None:
        try:
            self.x11.XCloseDisplay(self.dpy)
        except Exception:  # noqa: BLE001
            pass
