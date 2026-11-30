#!/usr/bin/env python3
"""Vigilante de Decky (servicio del sistema, como root). Solo biblioteca estándar.

Hace dos cosas, las dos reiniciando plugin_loader sin dejar plugins vivos:
  1. Si Steam está en Modo Juego y Decky no está cargado dentro durante un rato (pasa al volver del escritorio), lo reinicia.
  2. Si QAM Rail lo pide (crea el archivo de petición), lo reinicia: el plugin no tiene permisos para hacerlo solo.
Salvaguardas: no actúa si no puede saber el estado, si tú paraste plugin_loader, ni más de 3 veces en 10 minutos.
Uso:  decky_guard.py [--estado]    (--estado solo mira y lo dice; no toca nada)"""
import base64
import json
import os
import socket
import struct
import subprocess
import sys
import time
import urllib.request

HOST, PORT = "127.0.0.1", 8080
UNIT = "plugin_loader"
KILL = f"/sys/fs/cgroup/system.slice/{UNIT}.service/cgroup.kill"
GAME_PAGE = "Steam Big Picture Mode"
JS = "typeof window.DeckyPluginLoader"

EVERY = 3.0            # segundos entre miradas
LOST_FOR = 45.0        # Decky ausente de seguido antes de actuar (Steam recién abierto tarda en cargarlo)
GRACE = 90.0           # tras reiniciar, no se vuelve a juzgar
MAX_RESTARTS, WINDOW = 3, 600.0
REQUEST_TTL = 120.0    # una petición más vieja se descarta


# ---------------------------------------------------------------- decisión (pura, probada)
class Guard:
    def __init__(self):
        self.lost_since = None
        self.restarts = []
        self.quiet_until = 0.0

    def allowed(self, now: float) -> bool:
        self.restarts = [t for t in self.restarts if now - t < WINDOW]
        return len(self.restarts) < MAX_RESTARTS

    def step(self, now: float, state: str, requested: bool, unit_active: bool) -> str:
        """state: ok · lost · unknown. Devuelve «» o el motivo para reiniciar («pedido» / «decky perdido»)."""
        if requested:
            self.lost_since = None
            return "pedido" if self.allowed(now) else ""
        if state != "lost" or not unit_active or now < self.quiet_until:
            self.lost_since = None
            return ""
        self.lost_since = now if self.lost_since is None else self.lost_since
        return "decky perdido" if now - self.lost_since >= LOST_FOR and self.allowed(now) else ""

    def done(self, now: float) -> None:
        self.restarts.append(now)
        self.lost_since = None
        self.quiet_until = now + GRACE


# ---------------------------------------------------------------- mirar Steam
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


def probe(pages=None, evaluate=_evaluate) -> str:
    """ok: Decky dentro de Steam · lost: Modo Juego sin Decky · unknown: no se puede saber (escritorio, Steam abriendo…)."""
    try:
        if pages is None:
            with urllib.request.urlopen(f"http://{HOST}:{PORT}/json/list", timeout=4) as r:
                pages = json.load(r)
        titles = {p.get("title"): p.get("webSocketDebuggerUrl") for p in pages}
        if GAME_PAGE not in titles or not titles.get("SharedJSContext"):
            return "unknown"
        kind = evaluate(titles["SharedJSContext"], JS)
        return "ok" if kind in ("object", "function") else "lost" if kind == "undefined" else "unknown"
    except Exception:  # noqa: BLE001 — cualquier duda es «no se sabe»
        return "unknown"


# ---------------------------------------------------------------- actuar
def unit_active() -> bool:
    return subprocess.run(["systemctl", "is-active", "--quiet", UNIT]).returncode == 0


def take_request(path: str, now: float | None = None) -> bool:
    """¿Hay petición reciente? La consume. Solo se borra el propio archivo o enlace (nunca a lo que apunte)."""
    if not path:
        return False
    try:
        age = (time.time() if now is None else now) - os.lstat(path).st_mtime
        os.unlink(path)
    except OSError:
        return False
    return age < REQUEST_TTL


def restart(run=subprocess.run, sleep=time.sleep, kill_path: str = KILL) -> None:
    """Parar, matar lo que quede en su cgroup (KillMode=process deja los plugins vivos) y arrancar SIEMPRE."""
    try:
        run(["systemctl", "stop", UNIT], timeout=60)
        if os.path.exists(kill_path):
            with open(kill_path, "w") as fh:
                fh.write("1")
        sleep(1)
    finally:
        run(["systemctl", "start", UNIT], timeout=60)


def log(text: str) -> None:
    print(text, flush=True)


def main() -> None:
    if "--estado" in sys.argv:
        print(f"Decky en Steam: {probe()} · {UNIT}: {'activo' if unit_active() else 'parado'}")
        return
    request = os.environ.get("QAM_REQUEST", "")
    guard, limited = Guard(), False
    log(f"vigilante en marcha (petición: {request or 'ninguna'})")
    while True:
        try:
            asked = take_request(request)
            why = guard.step(time.monotonic(), "unknown" if asked else probe(), asked, True if asked else unit_active())
            if why:
                if why == "pedido":
                    time.sleep(3)              # que el plugin alcance a responder
                log(f"reinicio Decky: {why}")
                restart()
                guard.done(time.monotonic())
            full = not guard.allowed(time.monotonic())
            if full and not limited:
                log(f"límite alcanzado ({MAX_RESTARTS} en {int(WINDOW / 60)} min): no toco más por ahora")
            limited = full
        except Exception as ex:  # noqa: BLE001 — el vigilante no puede morir por una mirada fallida
            log(f"error: {type(ex).__name__}: {ex}")
        time.sleep(EVERY)


if __name__ == "__main__":
    main()
