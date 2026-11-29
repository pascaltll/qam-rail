#!/usr/bin/env python3
"""¿Por qué no llegan las teclas a una app? Abre en Edge una página local con un cuadro de texto, envía teclas de varias formas (con el mismo
código XTest que QAM) y la página dice qué recibió. Solo escribe texto de prueba; no lee nada de lo que escribe el usuario.

    [QAM_APP=id_flatpak] python3 scripts/probar_teclado_app.py     (por defecto com.microsoft.Edge; la app debe estar delante)
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "py_modules"))
import qam_pad as q  # noqa: E402

DISPLAY = ":0"
TITLE = "QAM-prueba-teclado"
APP = __import__("os").environ.get("QAM_APP", "com.microsoft.Edge")   # QAM_APP=org.mozilla.firefox para Firefox
WM_CLASS = "firefox" if "firefox" in APP.lower() else "microsoft-edge"
PAGE = """<!doctype html><meta charset=utf-8><title>%s</title>
<body style="margin:0;background:#123"><textarea id=t autofocus style="width:100vw;height:100vh;font-size:48px;border:0"></textarea>
<script>
let n=0,keys=0;
const send=()=>fetch('/ev',{method:'POST',body:JSON.stringify({value:t.value,keys,focus:document.hasFocus(),active:document.activeElement===t,n})});
addEventListener('keydown',()=>{keys++;send()});t.addEventListener('input',send);
setInterval(async()=>{const c=await (await fetch('/cmd')).json();if(c.n!==n){n=c.n;keys=0;t.value=''}send()},150);
</script>""" % TITLE

state: dict = {}
cmd = {"n": 0}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _out(self, body: str, kind: str):
        data = body.encode()
        self.send_response(200)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/cmd":
            self._out(json.dumps(cmd), "application/json")
        else:
            self._out(PAGE, "text/html")

    def do_POST(self):
        state.update(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self._out("{}", "application/json")


def run(*a: str) -> str:
    return subprocess.run(a, capture_output=True, text=True, env={**__import__("os").environ, "DISPLAY": DISPLAY}).stdout


def windows() -> list:
    """[(id, título)] de todas las ventanas con nombre."""
    out = []
    for m in re.finditer(r"^\s*(0x[0-9a-f]+) (.*)$", run("xwininfo", "-root", "-tree"), re.M):
        out.append((int(m.group(1), 16), m.group(2)))
    return out


def steam_window() -> int:
    for wid, _name in windows():
        if "STEAM_OVERLAY(CARDINAL)" in run("xprop", "-id", hex(wid), "STEAM_OVERLAY"):
            return wid
    return 0


def app_in_front() -> bool:
    """¿gamescope tiene delante a Edge, sin la capa de Steam encima?"""
    ids = set()
    for wid, name in windows():
        if f'"{WM_CLASS}"' in name.lower():
            ids |= set(re.findall(r"= (\d+)", run("xprop", "-id", hex(wid), "STEAM_GAME")))
    front = re.findall(r"= (\d+)", run("xprop", "-root", "GAMESCOPE_FOCUSED_APP"))
    steam = steam_window()
    up = steam and run("xprop", "-id", hex(steam), "STEAM_OVERLAY").strip().endswith("= 1")
    return bool(front) and front[0] in ids and not up


def qam_target() -> int:
    """La última ventana a la que QAM mandó teclas, según su registro."""
    try:
        log = (Path.home() / "homebrew/settings/qam-rail-dev/desktop-tag.log").read_text(errors="replace")
        return int(re.findall(r"tecla .*? → ventana (0x[0-9a-f]+)", log)[-1], 16)
    except (OSError, IndexError):
        return 0


def main() -> None:
    end = time.time() + 480
    print("esperando a que Edge esté delante, con el panel y el teclado cerrados…", flush=True)
    while not app_in_front():
        if time.time() > end:
            sys.exit("Edge no llegó a estar delante.")
        time.sleep(1)
    time.sleep(3)
    print("empieza; no toques nada durante 40 segundos", flush=True)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_port}/"
    subprocess.Popen(["flatpak", "run", APP, url], env={**__import__("os").environ, "DISPLAY": DISPLAY},
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    end = time.time() + 40
    while "value" not in state and time.time() < end:
        time.sleep(0.2)
    if "value" not in state:
        sys.exit("La app no cargó la página de prueba en 40 s.")
    time.sleep(2)

    x = q.XOut(DISPLAY, None)
    mine = [w for w, name in windows() if TITLE in name]
    page_win = mine[0] if mine else 0
    before = qam_target()
    steam = steam_window()
    print(f"ventana de la prueba {hex(page_win)} · última usada por QAM {hex(before)} · Steam {hex(steam)} · foco {hex(x.focus_window())}")
    w, h = 1920, 1080

    def overlay(v: int) -> None:
        if steam:
            run("xprop", "-id", hex(steam), "-f", "STEAM_OVERLAY", "32c", "-set", "STEAM_OVERLAY", str(v))

    def case(name: str, target: int, up: bool, text: str = "abc", mod: str = "lock", ch: str = "remap") -> None:
        cmd["n"] += 1
        time.sleep(0.8)
        x.move_abs(w // 2, h // 2)
        x.flush()
        time.sleep(0.1)
        x.button(1, True)
        x.flush()
        time.sleep(0.07)
        x.button(1, False)
        x.flush()
        time.sleep(0.6)
        after_tap = x.focus_window()
        if up:
            overlay(1)
            time.sleep(0.8)
        if target and not x.focus_within(target):
            x.focus(target)
        x.mod_mode, x.char_mode = mod, ch
        for c in text:
            x.type_char(c)
            x.flush()
            time.sleep(0.15)
        time.sleep(1.0)
        got, keys, foc, now = state.get("value", ""), state.get("keys", 0), state.get("focus"), x.focus_window()
        if up:
            overlay(0)
            time.sleep(0.8)
        ok = "BIEN " if got == text else "FALLA"
        print(f"{ok} {name:48} recibió {got!r:8} teclas={keys} página_con_foco={foc} foco_toque={hex(after_tap)} foco_al_escribir={hex(now)}")

    try:
        for up, label in ((False, "capa abajo"), (True, "capa de Steam arriba")):
            case(f"{label}: sin cambiar el foco", 0, up)
            case(f"{label}: foco a la ventana visible", page_win, up)
            if before and before != page_win:
                case(f"{label}: foco a la que usó QAM", before, up)
        case("símbolos y mayúsculas (capa arriba)", page_win, True, text="A@ñ1")
    finally:
        overlay(0)
        if page_win and any(wid == page_win and TITLE in name for wid, name in windows()):
            x.focus(page_win)
            x.key("ctrl+w")   # cierra solo la pestaña de la prueba
            x.flush()
        x.close()
        srv.shutdown()


if __name__ == "__main__":
    main()
