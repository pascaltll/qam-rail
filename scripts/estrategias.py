#!/usr/bin/env python3
"""¿Qué forma de dibujar el panel conviene en cada nivel de juego? Abre el panel con cada variante, en orden barajado,
encima del benchmark (bajo, medio, alto) a varias potencias. Sin subida de potencia, para ver solo el efecto del panel.

  estrategias.py [--bases 10,15] [--veces 12]

No toques la consola. Deja ~/qam-tirones/estrategias-<fecha>/datos.json."""
import argparse, collections, json, os, random, signal, statistics, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.join(AQUI, "..", "py_modules"))
import qam_tdp_client as tdp
from matriz import PL1, cerrar, lanzar
from tirones import CERRAR_PANEL, DOC, SALIDA, Pagina, _leer

NIVELES = (("bajo", "--nivel 30 --cpu 1 --memoria 384"), ("medio", "--nivel 90 --cpu 3 --memoria 768"),
           ("alto", "--nivel 220 --cpu 5 --memoria 1536"))
# nombre → (dos pasos, panel mínimo)
VARIANTES = {"completo, un paso": ("off", "off", None), "completo, dos pasos": ("on", "off", None),
             "mínimo, un paso": ("off", "on", None), "mínimo, dos pasos": ("on", "on", None),
             "completo, montado": ("off", "off", "on")}   # montado: se mide ABRIR con el panel ya escondido
CLAVES = ("qam-rail:two-step", "qam-rail:lite", "qam-rail:keep-mounted", "qam-rail:menu-boost")
# Cuenta en la propia ventana: cuándo se pinta el marco, cuándo el contenido, y el peor hueco entre fotogramas.
ABRIR = """(async()=>{const d=%s,w=d.defaultView;let t0=0,prev=0,worst=0,shell=0,cont=0,sawS=false,sawC=false;
await new Promise(done=>{const tick=()=>{const t=Date.now();if(prev&&t-prev>worst)worst=t-prev;prev=t;
if(t0&&sawS&&!shell)shell=t-t0;if(t0&&sawC&&!cont)cont=t-t0;const r=d.querySelector('[data-qrail-root]');if(r)sawS=true;if(r&&r.querySelector('[data-qr-title]'))sawC=true;
if(t0&&(t-t0>2500||(cont&&t-t0>900))){done();return}w.requestAnimationFrame(tick)};w.requestAnimationFrame(tick);
w.requestAnimationFrame(()=>w.requestAnimationFrame(()=>{t0=Date.now();window.__qamRail.cmd('abrir')}))});
const r=d.querySelector('[data-qrail-root]');return JSON.stringify({marco:shell,contenido:cont,paron:worst,
foco:!!(r&&r.querySelector('.gpfocus')),nodos:r?r.getElementsByTagName('*').length:0})})()""" % DOC


def resumen(medidas):
    """[{marco, contenido, paron, foco, nodos}] → medianas. Puro (probado)."""
    if not medidas:
        return {"n": 0}
    m = lambda c: round(statistics.median(x[c] for x in medidas))
    return {"n": len(medidas), "marco": m("marco"), "contenido": m("contenido"), "paron": m("paron"), "nodos": m("nodos"),
            "lentas": sum(x["paron"] > 250 for x in medidas), "sin_foco": sum(not x["foco"] for x in medidas)}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--bases", default="10,15")
    ap.add_argument("--veces", type=int, default=12)
    a = ap.parse_args()
    if os.path.exists(os.path.expanduser("~/.qam-nav-stop")):
        raise SystemExit("PARADO: existe ~/.qam-nav-stop")
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit(0))
    pag, antes = Pagina(), tdp.call("state")
    previo = json.loads(pag.js(f"JSON.stringify({json.dumps(CLAVES)}.map(k=>window.localStorage.getItem(k)))"))
    poner = lambda k, v: pag.js(f"(window.localStorage.{'removeItem' if v is None else 'setItem'}({json.dumps(k)},{json.dumps(v)}),true)")
    carpeta = f"{SALIDA}/estrategias-{time.strftime('%Y%m%d-%H%M%S')}"
    os.makedirs(carpeta)
    filas = []
    try:
        cerrar()
        poner("qam-rail:menu-boost", "off")
        for base in (int(x) for x in a.bases.split(",")):
            tdp.call("set", watts=base)
            time.sleep(5)
            for nivel, args in NIVELES:
                lanzar(pag, f"fija {args} --minutos 30")
                time.sleep(15)
                medidas = collections.defaultdict(list)
                for _ in range(a.veces):
                    for nombre in random.sample(list(VARIANTES), len(VARIANTES)):
                        pag.js(CERRAR_PANEL)
                        time.sleep(1)
                        pag.js(CERRAR_PANEL)   # con el panel montado la primera lo esconde y la segunda lo cierra de verdad
                        time.sleep(2.5)
                        for k, v in zip(CLAVES, VARIANTES[nombre]):
                            poner(k, v)
                        if VARIANTES[nombre][2] == "on":   # una apertura para montarlo y esconderlo; la medida es la siguiente
                            pag.js(ABRIR)
                            time.sleep(1.5)
                            pag.js(CERRAR_PANEL)
                            time.sleep(2.5)
                        medidas[nombre].append(json.loads(pag.js(ABRIR)))
                filas += [{"base": base, "nivel": nivel, "variante": v, **resumen(medidas[v])} for v in VARIANTES]
                with open(f"{carpeta}/datos.json", "w") as f:
                    json.dump({"cuando": time.strftime("%F %R"), "filas": filas}, f, ensure_ascii=False)
                pag.js(CERRAR_PANEL)
                cerrar()
                print("hecho", base, "W ·", nivel, flush=True)
    finally:
        pag.js(CERRAR_PANEL)
        time.sleep(1)
        pag.js(CERRAR_PANEL)   # escondido (montado): la primera esconde, la segunda cierra de verdad
        cerrar()
        for k, v in zip(CLAVES, previo):
            poner(k, v)
        tdp.call("set", watts=antes.get("global_watts") or 15)
        time.sleep(3)
        print("devuelto:", _leer(PL1).strip(), "W")
        print("datos:", f"{carpeta}/datos.json")
    for x in filas:
        print(f"{x['base']} W · {x['nivel']:5} · {x['variante']:19}: marco {x['marco']:4} · contenido {x['contenido']:4} · parón {x['paron']:4} · >250 {x['lentas']}/{x['n']} · nodos {x['nodos']} · sin foco {x['sin_foco']}")


if __name__ == "__main__":
    main()
