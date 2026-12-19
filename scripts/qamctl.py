#!/usr/bin/env python3
"""Órdenes directas al QAM de QAM Rail desde la terminal (depurar y automatizar). Habla con Steam por CDP (127.0.0.1:8080).

  scripts/qamctl.py abrir | cerrar | estado | plugins | ayuda
  scripts/qamctl.py seccion apps            (home, game, energy, display, connect, apps, social, notices, more)
  scripts/qamctl.py pestana plugins         (apps, steam, plugins)
  scripts/qamctl.py plugin GameFix          (abre un plugin de Decky en la columna; abre el QAM si hace falta)
  scripts/qamctl.py cerrar-columna
  scripts/qamctl.py captura                 (captura de pantalla con capax.py; imprime la ruta)
  scripts/qamctl.py js '<expresión>'        (evalúa JS en SharedJSContext, donde viven Decky y QAM Rail)

Varias órdenes seguidas: separadas por «,»  →  scripts/qamctl.py plugin GameFix , captura
"""
import json
import os
import subprocess
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import captura  # noqa: E402  (cliente CDP mínimo que ya usan los demás scripts)


def _shared():
    tabs = json.load(urllib.request.urlopen("http://127.0.0.1:8080/json", timeout=3))
    t = next(p for p in tabs if p.get("title") == "SharedJSContext")
    return captura._ws_class()(t["webSocketDebuggerUrl"])


def _eval(ws, expr, wait=True):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": wait, "returnByValue": True})
    res = r.get("result", {})
    if "exceptionDetails" in r or res.get("subtype") == "error":
        return {"ok": False, "msg": str(res.get("description") or r.get("exceptionDetails"))[:300]}
    return res.get("value")


def run(words, ws):
    if not words:
        return {"ok": False, "msg": __doc__.strip()}
    if words[0] == "captura":
        out = subprocess.run([sys.executable, os.path.join(HERE, "capax.py")], capture_output=True, text=True, timeout=60)
        return {"ok": out.returncode == 0, "msg": (out.stdout.strip().splitlines() or ["?"])[-1]}
    if words[0] == "js":
        return {"ok": True, "msg": _eval(ws, " ".join(words[1:]))}
    line = " ".join(words)
    r = _eval(ws, "(window.__qamRail && window.__qamRail.cmd) ? window.__qamRail.cmd(%s) : ({ok:false,msg:'QAM Rail sin órdenes directas (¿versión anterior a dev.185 o canal en pausa?)'})" % json.dumps(line))
    return r if isinstance(r, dict) else {"ok": False, "msg": str(r)}


def main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__.strip())
        return 0
    ws = _shared()
    rc = 0
    groups, cur = [], []
    for w in argv:
        if w == ",":
            groups.append(cur)
            cur = []
        else:
            cur.append(w)
    groups.append(cur)
    for g in groups:
        r = run(g, ws)
        print(("✓ " if r.get("ok") else "✗ ") + str(r.get("msg")))
        rc = rc or (0 if r.get("ok") else 1)
    return rc


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
