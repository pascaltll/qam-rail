#!/usr/bin/env python3
"""Con el toque nativo, ¿puede QAM saber que tocaste un campo de texto? Lee la pantalla táctil SIN agarrarla, lleva el puntero al punto de cada
toque y mira si el cursor es el de texto; la página dice qué se tocó de verdad. Deja el modo táctil y el ajuste de QAM como estaban.

    python3 scripts/probar_toque_texto.py     (Edge delante, con el panel y el teclado cerrados)
"""
from __future__ import annotations

import json
import os
import select
import signal
import struct
import subprocess
import sys
import threading
import time
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import probar_teclado_app as t  # noqa: E402
import probar_toque_nativo as nat  # noqa: E402
import qam_pad as q  # noqa: E402

SECONDS = 60
FIELD = '<input style="width:70%;font-size:30px;padding:18px;margin:20px 0" placeholder="CAMPO {n}: tócame">'
FILL = "".join(f"<p>Texto normal {i}. Tocar aquí NO debería contar como campo.</p>" for i in range(1, 7))
BUTTON = '<button style="font-size:28px;padding:18px">Botón (no es un campo)</button>'
nat.PAGE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>QAM-prueba-toque</title>
<body style="font:20px sans-serif;margin:24px">
<div id=s style="position:fixed;top:0;left:0;right:0;background:#fd0;color:#000;padding:10px;z-index:1">Espera…</div><div style="height:50px"></div>
%s
<script>
const d={start:0,taps:[],maxY:0};let p=null;
addEventListener('touchstart',e=>{d.start++;const f=e.touches[0];p={x:f.clientX,y:f.clientY,t:Date.now(),field:/INPUT|TEXTAREA/.test(e.target.tagName),what:e.target.tagName}},{passive:true});
addEventListener('touchend',e=>{if(!p)return;const f=e.changedTouches[0];
 if(Math.hypot(f.clientX-p.x,f.clientY-p.y)<10&&Date.now()-p.t<400)d.taps.push({at:Date.now()/1000,field:p.field,what:p.what});p=null},{passive:true});
addEventListener('scroll',()=>d.maxY=Math.max(d.maxY,Math.round(scrollY)),{passive:true});
setInterval(async()=>{try{const c=await (await fetch('/ev',{method:'POST',body:JSON.stringify(d)})).json();s.textContent=c.msg}catch(e){}},200);
</script>""" % (FIELD.format(n=1) + FILL + FIELD.format(n=2) + BUTTON + FILL + FIELD.format(n=3) + FILL * 4)


def touch_device():
    """(ruta, rango X, rango Y) de la primera pantalla táctil."""
    import fcntl
    for d in q.parse_touch(Path("/proc/bus/input/devices").read_text(errors="replace")):
        path = "/dev/input/" + d["event"]
        fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK)
        ranges = []
        for code in (q.ABS_MT_POSITION_X, q.ABS_MT_POSITION_Y):
            buf = bytearray(24)
            fcntl.ioctl(fd, 0x80184540 + code, buf)
            _v, lo, hi, *_ = struct.unpack("6i", bytes(buf))
            ranges.append((lo, hi))
        return fd, ranges[0], ranges[1]
    sys.exit("No encuentro la pantalla táctil.")


def main() -> None:
    end = time.time() + 480
    print("esperando a que la app esté delante, con el panel y el teclado cerrados…", flush=True)
    while not t.app_in_front():
        if time.time() > end:
            sys.exit("La app no llegó a estar delante.")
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

    fd, rx, ry = touch_device()
    x = q.XOut(t.DISPLAY, None)
    conv = q.TouchScroll(rx, ry, x.screen_size())
    old_cfg, old_mode = nat.CFG.read_text(), nat.mode()
    if not old_mode:
        sys.exit("No pude leer el modo táctil actual: no cambio nada.")
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit("cortada"))
    seen: list = []      # (hora del toque, ¿cursor de texto?, descripción, x, y)
    checks: list = []    # (cuándo mirar, intento, hora del toque, x, y)
    pos, start, fingers, slot = [None, None], None, set(), 0
    try:
        nat.CFG.write_text(json.dumps({**json.loads(old_cfg), "on": False}))
        time.sleep(2.5)
        nat.set_mode("4")
        stop = time.time() + SECONDS
        print(f"toca los campos, el texto y el botón; arrastra también ({SECONDS} s)", flush=True)
        while time.time() < stop:
            nat.msg["msg"] = f"Toca CAMPOS, texto y botón; arrastra. Quedan {int(stop - time.time())} s"
            if nat.mode() != "4":
                nat.set_mode("4")
            if select.select([fd], [], [], 0.05)[0]:
                data = os.read(fd, 24 * 64)
                for i in range(0, len(data) - 23, 24):
                    _s, _u, typ, code, val = struct.unpack("llHHi", data[i:i + 24])
                    if typ == q.EV_ABS and code == q.ABS_MT_SLOT:
                        slot = val
                    elif typ == q.EV_ABS and code == q.ABS_MT_TRACKING_ID:
                        if val >= 0:
                            fingers.add(slot)
                            if len(fingers) == 1:
                                start = {"t": time.time(), "p": None, "multi": False}
                            elif start:
                                start["multi"] = True
                        else:
                            fingers.discard(slot)
                            if not fingers and start and start["p"] and not start["multi"] and time.time() - start["t"] < 0.4:
                                a, b = conv.to_abs(*start["p"]), conv.to_abs(*pos)
                                if abs(a[0] - b[0]) + abs(a[1] - b[1]) < 30:
                                    checks.append((time.time() + 0.15, 0, time.time(), *b))
                            if not fingers:
                                start = None
                    elif typ == q.EV_ABS and slot == 0 and code in (q.ABS_MT_POSITION_X, q.ABS_MT_POSITION_Y):
                        pos[0 if code == q.ABS_MT_POSITION_X else 1] = val
                    elif typ == q.EV_SYN and start and start["p"] is None and None not in pos:
                        start["p"] = tuple(pos)
            now = time.time()
            for c in [c for c in checks if now >= c[0]]:
                checks.remove(c)
                _when, tries, at, px, py = c
                x.move_abs(px + (tries % 2), py)   # un píxel de diferencia obliga a repintar el cursor
                x.flush()
                time.sleep(0.05)
                is_text, why = x.cursor_is_text()
                if is_text or tries >= 2:
                    seen.append((at, is_text, why, px, py))
                else:
                    checks.append((time.time() + 0.3, tries + 1, at, px, py))
    finally:
        nat.set_mode(old_mode)
        nat.CFG.write_text(old_cfg)
        nat.msg["msg"] = "Terminado: todo como antes"
        time.sleep(1)
        srv.shutdown()
        x.close()
        os.close(fd)
        print(f"restaurado: modo {nat.mode()} (era {old_mode}), táctil de QAM como estaba", flush=True)

    taps = nat.state.get("taps", [])
    right = total = 0
    for at, is_text, why, px, py in seen:
        near = min(taps, key=lambda k: abs(k["at"] - at), default=None)
        if not near or abs(near["at"] - at) > 0.6:
            print(f"  toque en {px},{py}: la página no lo registró · {why}")
            continue
        total += 1
        right += is_text == near["field"]
        print(f"  {'BIEN ' if is_text == near['field'] else 'FALLA'} tocó {near['what']:8} en {px},{py} · QAM diría {'texto' if is_text else 'no texto'} ({why})")
    print(f"aciertos {right}/{total} · toques leídos por QAM {len(seen)} · por la página {len(taps)} · la página se desplazó hasta {nat.state.get('maxY')} px")


if __name__ == "__main__":
    main()
