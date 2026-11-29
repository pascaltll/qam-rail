#!/usr/bin/env python3
"""¿Cuánto y cómo de fino se desplaza una app con cada forma de enviar la rueda? Compara la de QAM hoy (XTest, botones 4/5) con una rueda
virtual de alta resolución (uinput, REL_WHEEL_HI_RES). Deja abierta una página larga con un campo al final para probar el teclado.

    python3 scripts/medir_scroll.py     (Edge delante, con el panel y el teclado cerrados)
"""
from __future__ import annotations

import fcntl
import json
import os
import struct
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import probar_teclado_app as t  # noqa: E402  (añade py_modules al camino)
import qam_pad as q  # noqa: E402

APP = "com.microsoft.Edge"
ROWS = "".join(f"<p>Fila {i}: arrastra con el dedo y fíjate si la página sigue al dedo.</p>" for i in range(1, 241))
PAGE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>QAM-prueba-scroll</title>
<body style="font:20px sans-serif;margin:24px">%s
<h2>Campo al final: tócalo y escribe</h2><input style="width:90%%;font-size:28px;padding:12px;margin-bottom:8px" placeholder="escribe aquí">
<script>
let n=-1,ev=[],sc=0;
addEventListener('wheel',e=>ev.push(e.deltaY),{passive:true});addEventListener('scroll',()=>sc++,{passive:true});
const send=()=>fetch('/ev',{method:'POST',body:JSON.stringify({n,y:scrollY,ev,sc,dpr:devicePixelRatio})}).catch(()=>{});
setInterval(async()=>{try{const c=await (await fetch('/cmd')).json();
 if(c.n!==n){n=c.n;scrollTo({top:c.y,behavior:'instant'});await new Promise(r=>setTimeout(r,250));ev=[];sc=0}send()}catch(e){}},150);
</script>""" % ROWS

state: dict = {}
cmd = {"n": 0, "y": 0}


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


class Wheel:
    """Ratón virtual mínimo con rueda de alta resolución (120 unidades = un clic)."""

    def __init__(self):
        self.fd = os.open("/dev/uinput", os.O_WRONLY | os.O_NONBLOCK)
        for req, val in ((0x40045564, 1), (0x40045564, 2), (0x40045565, 0x110), (0x40045566, 0), (0x40045566, 1), (0x40045566, 8), (0x40045566, 11)):
            fcntl.ioctl(self.fd, req, val)
        fcntl.ioctl(self.fd, 0x405C5503, struct.pack("4H80sI", 3, 0x1234, 0x5678, 1, b"qam-rueda-prueba", 0))
        fcntl.ioctl(self.fd, 0x5501)
        self.acc = 0

    def _ev(self, typ: int, code: int, val: int):
        os.write(self.fd, struct.pack("llHHi", 0, 0, typ, code, val))

    def down(self, units: int):
        """Desplaza hacia abajo `units` (1/120 de clic)."""
        self._ev(2, 11, -units)
        self.acc += units
        while self.acc >= 120:
            self._ev(2, 8, -1)
            self.acc -= 120
        self._ev(0, 0, 0)

    def close(self):
        fcntl.ioctl(self.fd, 0x5502)
        os.close(self.fd)


def main() -> None:
    end = time.time() + 480
    print("esperando a que Edge esté delante, con el panel y el teclado cerrados…", flush=True)
    while not t.app_in_front():
        if time.time() > end:
            sys.exit("Edge no llegó a estar delante.")
        time.sleep(1)
    time.sleep(3)
    print("empieza; no toques nada durante 30 segundos", flush=True)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    subprocess.Popen(["flatpak", "run", APP, f"http://127.0.0.1:{srv.server_port}/"], env={**os.environ, "DISPLAY": t.DISPLAY},
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    while "y" not in state and time.time() < end:
        time.sleep(0.2)
    if "y" not in state:
        sys.exit("La app no cargó la página.")
    wheel = Wheel()
    x = q.XOut(t.DISPLAY, None)
    time.sleep(2)   # que gamescope vea el dispositivo nuevo

    def xclicks(n: int):
        for _ in range(n):
            x.wheel(1, 0)
            x.flush()
            time.sleep(0.05)

    def hires(units: int, times: int):
        for _ in range(times):
            wheel.down(units)
            time.sleep(0.016)

    def case(name: str, action):
        if not t.app_in_front():
            sys.exit("Edge dejó de estar delante: prueba detenida.")
        cmd.update(n=cmd["n"] + 1, y=2000)
        time.sleep(1.2)
        x.move_abs(960, 540)
        x.flush()
        time.sleep(0.2)
        y0 = state.get("y", 0)
        action()
        time.sleep(1.5)
        dpr = state.get("dpr", 1)
        moved = (state.get("y", 0) - y0) * dpr
        ev = state.get("ev", [])
        print(f"{name:42} avanzó {moved:7.1f} px de pantalla · eventos de rueda {len(ev):3} · cuadros con movimiento {state.get('sc', 0):3} · delta {ev[:3]}", flush=True)

    try:
        case("hoy: 1 clic de rueda (XTest)", lambda: xclicks(1))
        case("hoy: 6 clics (= 204 px de dedo)", lambda: xclicks(6))
        case("fina: 1 clic entero (uinput 120)", lambda: hires(120, 1))
        case("fina: 10 pasos de 12", lambda: hires(12, 10))
        case("fina: 40 pasos de 3", lambda: hires(3, 40))
        cmd.update(n=cmd["n"] + 1, y=0)
        time.sleep(1)
        print("listo: la página queda abierta; baja hasta el final para probar el campo", flush=True)
    finally:
        wheel.close()
        x.close()
        srv.shutdown()


if __name__ == "__main__":
    main()
