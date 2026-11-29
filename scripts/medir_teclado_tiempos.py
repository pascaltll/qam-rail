#!/usr/bin/env python3
"""¿En qué se va el tiempo al abrir y cerrar el teclado grande? Lo abre y cierra 5 veces por CDP (modo prueba: no escribe), primero esperando el fundido y luego sin él, y anota cuándo
aparece en el DOM, cuándo termina el fundido de Steam, cuándo sube el overlay, cuándo se ve y cuánto tarda en irse.

    python3 scripts/medir_teclado_tiempos.py     (una app delante, panel y teclado cerrados; no tocar ~20 s)
"""
from __future__ import annotations

import statistics
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bp_teclado  # noqa: E402
import probar_teclado_app as t  # noqa: E402
import qam_pad as q  # noqa: E402

JS = r"""(()=>{const w=document.querySelector('.qk-wrap'); if(!w) return null;
let op=1; for(let n=w.parentElement;n;n=n.parentElement) op*=parseFloat(getComputedStyle(n).opacity)||0;
return {fade:op, pre:w.classList.contains('qk-pre'), own:+getComputedStyle(w).opacity}})()"""


def main() -> int:
    bp = bp_teclado._bp()
    if bp.parada_activa():
        print("PARADO por ~/.qam-nav-stop")
        return 2
    WS = bp._ws_class()
    ui, hook = bp.conectar(WS, "Steam Big Picture Mode"), bp.conectar(WS, "SharedJSContext")
    ev = lambda js: bp.evaluar(ui, js)      # noqa: E731
    hk = lambda js: bp.evaluar(hook, js)    # noqa: E731
    end = time.time() + 480
    print("esperando a que Edge o Firefox estén delante…", flush=True)

    def front() -> bool:
        for cls in ("microsoft-edge", "firefox"):
            t.WM_CLASS = cls
            if t.app_in_front():
                return True
        return False

    while not front():
        if time.time() > end:
            print("No hubo app delante.")
            return 2
        time.sleep(1)
    time.sleep(2)
    x = q.XOut(t.DISPLAY, None)
    steam = t.steam_window()
    overlay = lambda: x.cardinals("STEAM_OVERLAY", steam) == [1]   # noqa: E731
    rows: dict = {}
    add = lambda k, v: rows.setdefault(k, []).append(v)            # noqa: E731
    hk("window.__qamRailKbDry=true")
    try:
        for mode, label in ((False, "antes (esperando el fundido)"), (True, "rápido (sin fundido)")):
          hk(f"window.__qamRailKbFast={'true' if mode else 'false'}")
          rows.clear()
          for _ in range(5):
            if not front() or ev(JS) is not None:   # el usuario está usando el equipo, o el teclado no se cerró: no insistir encima
                raise RuntimeError("interrumpida: hay otra cosa delante o el teclado no se cerró")
            seen: dict = {}
            t0 = time.monotonic()
            hk("window.__qamRailKb.open()")
            while time.monotonic() - t0 < 4 and len(seen) < 4:
                s, o = ev(JS), overlay()
                ms = (time.monotonic() - t0) * 1000
                if s:
                    seen.setdefault("1 en el DOM", ms)
                    if s["fade"] >= 0.99:
                        seen.setdefault("2 fundido de Steam terminado", ms)
                    if o and not s["pre"] and s["own"] > 0.9:
                        seen.setdefault("4 teclado visible", ms)
                if o:
                    seen.setdefault("3 overlay arriba", ms)
                time.sleep(0.02)
            for k, v in seen.items():
                add(k, v)
            time.sleep(1.2)
            t1 = time.monotonic()
            hk("window.__qamRailKb.close()")
            down = gone = None
            while time.monotonic() - t1 < 4 and (down is None or gone is None):
                ms = (time.monotonic() - t1) * 1000
                if down is None and not overlay():
                    down = ms
                if gone is None and ev(JS) is None:
                    gone = ms
                time.sleep(0.02)
            add("5 cerrar: app visible (overlay abajo)", down or -1)
            add("6 cerrar: ruta fuera", gone or -1)
            time.sleep(1.5)
          print(f"== {label}", flush=True)
          for k in sorted(rows):
              v = rows[k]
              print(f"{k:42} mediana {statistics.median(v):6.0f} ms   (min {min(v):.0f}, máx {max(v):.0f}, n={len(v)})", flush=True)
    finally:
        hk("delete window.__qamRailKbFast")   # vuelve al valor por defecto
        hk("window.__qamRailKbDry=false")
        if hk("window.__qamRailKb.isOpen()"):
            hk("window.__qamRailKb.close()")
        x.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
