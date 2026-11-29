#!/usr/bin/env python3
"""¿Qué pasa si la ventana de la app se encoge a la parte que el teclado grande deja libre? Mide dónde la dibuja gamescope, si la app acepta el
tamaño y si lleva a la vista el campo enfocado. Restaura la ventana al terminar.

    python3 scripts/probar_ajuste_ventana.py CARPETA     (Edge delante, con el panel y el teclado cerrados)
"""
from __future__ import annotations

import ctypes
import json
import os
import re
import signal
import subprocess
import sys
import threading
import time
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import probar_teclado_app as t  # noqa: E402
import probar_toque_nativo as nat  # noqa: E402
import capax  # noqa: E402
import qam_pad as q  # noqa: E402

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
FREE_H = 518   # 1080 menos el 52 % que ocupa el teclado
nat.PAGE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>QAM-prueba-ajuste</title>
<body style="margin:0;background:#c06;color:#fff;font:24px sans-serif">
<div style="position:fixed;top:0;left:0;right:0;height:24px;background:#0a0">BORDE DE ARRIBA</div>
<div style="position:fixed;bottom:0;left:0;right:0;height:24px;background:#06c">BORDE DE ABAJO</div>
<div style="padding:40px">%s<input id=i style="font-size:30px;padding:12px;width:70%%" value="CAMPO DEL FINAL"></div>
<script>
setTimeout(()=>{i.scrollIntoView({block:'end',behavior:'instant'});scrollBy(0,-0);i.focus({preventScroll:true})},500);
setInterval(()=>{const r=i.getBoundingClientRect();fetch('/ev',{method:'POST',body:JSON.stringify(
 {start:0,w:innerWidth,h:innerHeight,top:Math.round(r.top),bottom:Math.round(r.bottom),dpr:devicePixelRatio,y:Math.round(scrollY)})}).catch(()=>{})},200);
</script>""" % ("<p>relleno</p>" * 40)


def geometry(wid: int) -> str:
    out = t.run("xwininfo", "-id", hex(wid))
    g = {k: re.search(rf"{k}:\s+(-?\d+)", out) for k in ("Absolute upper-left X", "Absolute upper-left Y", "Width", "Height")}
    return "{}x{}+{}+{}".format(*(g[k].group(1) if g[k] else "?" for k in ("Width", "Height", "Absolute upper-left X", "Absolute upper-left Y")))


def report(name: str, wid: int) -> None:
    time.sleep(2.5)
    s = nat.state
    d = s.get("dpr", 1)
    shot = OUT / f"ajuste-{name}.png"
    ok = capax.capturar_gamescope(shot)
    print(f"{name:14} ventana {geometry(wid)} · página {s.get('w')}x{s.get('h')} css · campo {s.get('top', 0) * d:.0f}..{s.get('bottom', 0) * d:.0f} px "
          f"de la ventana · visible={'sí' if 0 <= s.get('top', -1) and s.get('bottom', 1e9) <= s.get('h', 0) else 'no'} · captura {shot if ok else 'no'}", flush=True)


def main() -> None:
    end = time.time() + 480
    print("esperando a que Edge esté delante, con el panel y el teclado cerrados…", flush=True)
    while not t.app_in_front():
        if time.time() > end:
            sys.exit("Edge no llegó a estar delante.")
        time.sleep(1)
    time.sleep(2)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), nat.H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    subprocess.Popen(["flatpak", "run", nat.APP, f"http://127.0.0.1:{srv.server_port}/"], env={**os.environ, "DISPLAY": t.DISPLAY},
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    while "start" not in nat.state and time.time() < end:
        time.sleep(0.2)
    if "start" not in nat.state:
        sys.exit("La app no cargó la página.")
    time.sleep(1.5)
    x = q.XOut(t.DISPLAY, None)
    x.x11.XMoveResizeWindow.argtypes = [ctypes.c_void_p, ctypes.c_ulong, ctypes.c_int, ctypes.c_int, ctypes.c_uint, ctypes.c_uint]
    shown = x.cardinals("GAMESCOPE_FOCUSED_WINDOW")
    if not shown:
        sys.exit("gamescope no dice qué ventana muestra: no toco nada.")
    wid = shown[0]
    w, h = x.screen_size()
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit("cortada"))
    try:
        report("0-antes", wid)
        x.resize(wid, w, FREE_H)
        report("1-encogida", wid)
        x.x11.XMoveResizeWindow(x.dpy, wid, 0, 0, w, FREE_H)
        x.flush()
        report("2-arriba", wid)
    finally:
        x.x11.XMoveResizeWindow(x.dpy, wid, 0, 0, w, h)
        x.flush()
        report("3-restaurada", wid)
        x.close()
        srv.shutdown()


if __name__ == "__main__":
    main()
