"""dev.188 · Si en Modo Juego aparece Steam de escritorio, se vuelve solo al Modo Juego (steam://open/bigpicture; no reinicia nada).

Visto en la Ally el 13-dic: algo que abre y cierra páginas en el navegador interno dejó Steam en su interfaz de escritorio dentro de
gamescope y los juegos quedaban tapados. Se mira por CEF (127.0.0.1:8080) si existe la ventana «Steam Big Picture Mode»."""
import base64
import json
import os
import socket
import struct
import time
import urllib.request

HOST, PORT = "127.0.0.1", 8080
PAGES_URL = f"http://{HOST}:{PORT}/json/list"
GAME_PAGE = "Steam Big Picture Mode"
EVERY = 3.0
LOST_FOR = 10.0                 # sin la interfaz de juego de seguido antes de actuar
MAX_TIMES, WINDOW = 3, 600.0    # si vuelve a caer una y otra vez, no insistir
OFF_FILE = "modo-off"           # crear este archivo en los ajustes del plugin la apaga


class Guard:
    """La decisión, sin efectos (probada aparte). `step` devuelve True cuando hay que pedir el Modo Juego."""

    def __init__(self):
        self.seen = False       # solo actúa si antes vio la interfaz de juego (así no compite con un Steam que arranca)
        self.lost_since = None
        self.times = []
        self.was_desktop = False  # hubo escritorio y aún no se ha recargado la interfaz

    def returned(self, state: str) -> bool:
        """True una sola vez cuando la interfaz de juego vuelve tras haber estado en escritorio (la haya devuelto quien la haya devuelto):
        Steam la creó de nuevo y QAM Rail quedó enganchado a la anterior (el panel no abre hasta recargar el plugin)."""
        if state == "desktop":
            self.was_desktop = True
        if state != "game" or not self.was_desktop:
            return False
        self.was_desktop = False
        return True

    def step(self, now: float, state: str) -> bool:
        if state == "game":
            self.seen, self.lost_since = True, None
            return False
        if state != "desktop":  # no se puede saber (Steam cerrándose o abriéndose, o fuera de gamescope): empezar de cero
            self.seen, self.lost_since = False, None
            return False
        if not self.seen:
            return False
        if self.lost_since is None:
            self.lost_since = now
        if now - self.lost_since < LOST_FOR:
            return False
        self.times = [t for t in self.times if now - t < WINDOW]
        if len(self.times) >= MAX_TIMES:
            return False
        self.times.append(now)
        self.lost_since = None
        return True


def gamescope_running(proc: str = "/proc") -> bool:
    try:
        for d in os.listdir(proc):
            if d.isdigit():
                try:
                    with open(os.path.join(proc, d, "comm"), encoding="utf-8", errors="replace") as f:
                        if f.read().strip() == "gamescope-wl":
                            return True
                except OSError:
                    continue
    except OSError:
        pass
    return False


def state(pages=None, session=None) -> str:
    """game · desktop (en gamescope pero sin la interfaz de juego) · unknown."""
    try:
        if not (gamescope_running() if session is None else session):
            return "unknown"
        if pages is None:
            with urllib.request.urlopen(PAGES_URL, timeout=4) as r:
                pages = json.load(r)
        titles = {p.get("title") for p in pages}
        if GAME_PAGE in titles:
            return "game"
        return "desktop" if "SharedJSContext" in titles else "unknown"
    except Exception:  # noqa: BLE001 — ante la duda no se toca nada
        return "unknown"


# cliente CDP mínimo (el mismo de scripts/decky_guard.py, que no va dentro del plugin)
def _evaluate(url: str, expr: str, timeout: float = 5.0):
    """Runtime.evaluate por websocket (cliente mínimo)."""
    path = url.split(f":{PORT}", 1)[1]
    with socket.create_connection((HOST, PORT), timeout=timeout) as s:
        key = base64.b64encode(os.urandom(16)).decode()
        s.sendall((f"GET {path} HTTP/1.1\r\nHost: {HOST}:{PORT}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                   f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        buf = b""

        def need(n):
            nonlocal buf
            while len(buf) < n:
                chunk = s.recv(65536)
                if not chunk or len(buf) > 4_000_000:
                    raise OSError("conexión cerrada")
                buf += chunk

        while b"\r\n\r\n" not in buf:
            need(len(buf) + 1)
        head, buf = buf.split(b"\r\n\r\n", 1)
        if b" 101 " not in head.split(b"\r\n", 1)[0]:
            raise OSError("sin websocket")
        data = json.dumps({"id": 1, "method": "Runtime.evaluate", "params": {"expression": expr, "returnByValue": True}}).encode()
        mask = os.urandom(4)
        size = bytes([0x80 | len(data)]) if len(data) < 126 else b"\xfe" + struct.pack(">H", len(data))
        s.sendall(b"\x81" + size + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            need(2)
            op, n = buf[0] & 0x0F, buf[1] & 0x7F
            off = 2
            if n == 126:
                need(4)
                n, off = struct.unpack(">H", buf[2:4])[0], 4
            elif n == 127:
                need(10)
                n, off = struct.unpack(">Q", buf[2:10])[0], 10
            need(off + n)
            frame, buf = buf[off:off + n], buf[off + n:]
            if op == 1:
                msg = json.loads(frame)
                if msg.get("id") == 1:
                    return msg.get("result", {}).get("result", {}).get("value")
    raise OSError("sin respuesta")


def reload_plugin(name: str, pages=None, evaluate=None) -> bool:
    """Pide a Decky que recargue SOLO este plugin (no reinicia Decky ni Steam). No espera: la recarga se lleva a este proceso."""
    try:
        if pages is None:
            with urllib.request.urlopen(PAGES_URL, timeout=4) as r:
                pages = json.load(r)
        url = next(p["webSocketDebuggerUrl"] for p in pages if p.get("title") == "SharedJSContext")
        expr = f"(window.DeckyBackend.call('loader/reload_plugin', {json.dumps(name)}), 'ok')"
        return (evaluate or _evaluate)(url, expr) == "ok"
    except Exception:  # noqa: BLE001
        return False
