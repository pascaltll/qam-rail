#!/usr/bin/env python3
"""Prueba del panel siempre montado con el benchmark haciendo de juego (docs/panel-montado.md).
Abre, esconde, muestra, esconde y cierra de verdad; en cada paso anota a quién da el foco gamescope (769 = Steam),
cuántas peticiones de composición hay y si la capa se ve. Toma la pantalla unos 40 s: no tocar la consola.
  python3 scripts/montado.py            (enciende el ajuste solo durante la prueba y lo deja como estaba)"""
import json, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from matriz import cerrar, lanzar
from tirones import Pagina

LEER = """(()=>{const w=SteamUIStore.WindowStore.GamepadUIMainWindowInstance;const c=w.CompositionStateStore;const m=c.m_mapCompositionStateRequests;
const el=w.BrowserWindow.document.querySelector("[data-qrail-root]");const l=el&&el.closest(".ModalOverlayContent")&&el.closest(".ModalOverlayContent").parentElement;
return JSON.stringify({peticiones:m&&m.size,estado:c.m_eLatestCompositionState,capa:l?(l.style.visibility||"visible"):"sin panel"})})()"""


def foco():
    s = subprocess.run("DISPLAY=:0 xprop -root GAMESCOPE_FOCUSED_APP", shell=True, capture_output=True, text=True).stdout
    return s.split("=")[-1].strip()


def main():
    pag, out = Pagina(), []

    def paso(nombre, js=None, espera=1.5):
        if js:
            r = pag.js(js)
            if isinstance(r, str) and r.startswith("ERR"):
                print("aviso:", nombre, r)
        time.sleep(espera)
        d = {"paso": nombre, "foco": foco(), **json.loads(pag.js(LEER) or "{}")}
        out.append(d)
        print(d, flush=True)

    previo = pag.js('localStorage.getItem("qam-rail:keep-mounted")')
    try:
        lanzar(pag, "juego --tipo medio --minutos 4")
        time.sleep(8)
        paso("juego solo")
        pag.js('localStorage.setItem("qam-rail:keep-mounted","on")')
        paso("abierto", "DFL.Navigation.OpenQuickAccessMenu()", 2)
        paso("escondido", "__qamRail.cmd('esconder')")
        paso("mostrado", "DFL.Navigation.OpenQuickAccessMenu()")
        paso("escondido otra vez", "__qamRail.cmd('esconder')")
        paso("cerrado de verdad", "window.__qamRailNativo&&0;(window.__qamRailCloseModal||(()=>{}))()")
    finally:
        pag.js('localStorage.removeItem("qam-rail:keep-mounted")' if previo is None else f'localStorage.setItem("qam-rail:keep-mounted",{json.dumps(previo)})')
        pag.js("(window.__qamRailCloseModal||(()=>{}))()")
        cerrar()
    carpeta = os.path.expanduser("~/qam-tirones")
    json.dump(out, open(f"{carpeta}/montado-{time.strftime('%Y%m%d-%H%M%S')}.json", "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
