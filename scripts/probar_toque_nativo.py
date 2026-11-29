#!/usr/bin/env python3
"""¿Le llegan a Edge los dedos de verdad si gamescope entrega el toque en modo nativo? Durante 40 s pausa el táctil de QAM, pone
STEAM_TOUCH_CLICK_MODE=4 y la página cuenta lo que recibe. Al terminar (o si se corta) deja las dos cosas como estaban.

    python3 scripts/probar_toque_nativo.py     (Edge delante, con el panel y el teclado cerrados)
"""
from __future__ import annotations

import json
import os
import re
import signal
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import probar_teclado_app as t  # noqa: E402

APP = "com.microsoft.Edge"
CFG = Path.home() / "homebrew/settings/qam-rail-dev/touch-scroll.json"
SECONDS = 40
ROWS = "".join(f"<p>Fila {i}: pellizca para acercar y alejar, y arrastra con un dedo.</p>" for i in range(1, 121))
PAGE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>QAM-prueba-toque</title>
<body style="font:20px sans-serif;margin:24px">
<div id=s style="position:fixed;top:0;left:0;right:0;background:#fd0;color:#000;padding:10px">Espera…</div><div style="height:60px"></div>%s
<script>
const d={start:0,move:0,max:0,ptr:{},wheel:0,scale:1,minScale:1,maxScale:1,y:0};
for(const n of ['touchstart','touchmove'])addEventListener(n,e=>{d[n.slice(5)]++;d.max=Math.max(d.max,e.touches.length)},{passive:true});
addEventListener('pointerdown',e=>d.ptr[e.pointerType]=(d.ptr[e.pointerType]||0)+1);
addEventListener('wheel',()=>d.wheel++,{passive:true});
setInterval(async()=>{const v=visualViewport.scale;d.scale=v;d.minScale=Math.min(d.minScale,v);d.maxScale=Math.max(d.maxScale,v);d.y=Math.round(scrollY);
 try{const c=await (await fetch('/ev',{method:'POST',body:JSON.stringify(d)})).json();
 s.textContent=c.msg+' · dedos a la vez: '+d.max+' · toques: '+d.start+' · zoom: '+v.toFixed(2)}catch(e){}},200);
</script>""" % ROWS

state: dict = {}
msg = {"msg": "Espera…"}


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
        self._out(PAGE, "text/html")

    def do_POST(self):
        state.update(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self._out(json.dumps(msg), "application/json")


def mode() -> str:
    m = re.search(r"= (\d+)", t.run("xprop", "-root", "STEAM_TOUCH_CLICK_MODE"))
    return m.group(1) if m else ""


def set_mode(v: str) -> None:
    t.run("xprop", "-root", "-f", "STEAM_TOUCH_CLICK_MODE", "32c", "-set", "STEAM_TOUCH_CLICK_MODE", v)


def main() -> None:
    end = time.time() + 480
    print("esperando a que Edge esté delante, con el panel y el teclado cerrados…", flush=True)
    while not t.app_in_front():
        if time.time() > end:
            sys.exit("Edge no llegó a estar delante.")
        time.sleep(1)
    time.sleep(2)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    subprocess.Popen(["flatpak", "run", APP, f"http://127.0.0.1:{srv.server_port}/"], env={**os.environ, "DISPLAY": t.DISPLAY},
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    while "start" not in state and time.time() < end:
        time.sleep(0.2)
    if "start" not in state:
        sys.exit("La app no cargó la página.")

    old_cfg, old_mode = CFG.read_text(), mode()
    if not old_mode:
        sys.exit("No pude leer el modo táctil actual: no cambio nada.")
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit("cortada"))
    overwritten = 0
    try:
        CFG.write_text(json.dumps({**json.loads(old_cfg), "on": False}))   # QAM suelta la pantalla táctil
        time.sleep(2.5)
        set_mode("4")
        stop = time.time() + SECONDS
        print(f"PELLIZCA y arrastra ahora ({SECONDS} s)", flush=True)
        while time.time() < stop:
            msg["msg"] = f"PELLIZCA y arrastra: quedan {int(stop - time.time())} s"
            if mode() != "4":
                overwritten += 1
                set_mode("4")
            time.sleep(0.3)
    finally:
        set_mode(old_mode)
        CFG.write_text(old_cfg)
        msg["msg"] = "Terminado: todo como antes"
        time.sleep(1)
        srv.shutdown()
        print(f"restaurado: modo {mode()} (era {old_mode}), táctil de QAM como estaba", flush=True)
    print(f"toques={state.get('start')} movimientos={state.get('move')} dedos_a_la_vez={state.get('max')} punteros={state.get('ptr')} "
          f"ruedas={state.get('wheel')} zoom_min={state.get('minScale', 1):.2f} zoom_max={state.get('maxScale', 1):.2f} scrollY={state.get('y')} "
          f"veces_que_Steam_cambió_el_modo={overwritten}", flush=True)


if __name__ == "__main__":
    main()
