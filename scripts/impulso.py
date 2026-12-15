#!/usr/bin/env python3
"""¿Cuánta subida de potencia hace falta? Abre el panel y cambia de sección con distintos niveles de impulso, con la
misma carga, en orden barajado para que el calentamiento no favorezca a ninguno.

  impulso.py                                   +0, +3, +6, 25 y 30 W, a 10 y 15 W de base
  impulso.py --niveles +0,+3,25 --bases 10 --veces 20

Usa el servicio de potencia propio y apaga mientras tanto el impulso del plugin. Al acabar lo deja como estaba.
No toques la consola. Deja ~/qam-tirones/impulso-<fecha>/datos.json (lo enseña panel.py)."""
import argparse, io, json, os, random, signal, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.join(AQUI, "..", "py_modules"))
import qam_tdp_client as tdp
from matriz import PL1, cerrar, lanzar
from resistencia import Prueba, codigo
from tirones import CERRAR_PANEL, PARAR, SALIDA, Pagina, Sistema, _leer

CARGAS = (("juego medio", "--nivel 90 --cpu 2 --memoria 768"), ("gráfica al límite", "--nivel 320 --cpu 4 --memoria 1024"))
ACCIONES = (("abrir panel", "window.__qamRail.cmd('abrir').then(()=>true)"), ("sección themes", "(window.__qamRailUI?.go('themes'),true)"))
CLAVE = "qam-rail:menu-boost"


# ---------------- puro (probado en tests/py/test_impulso.py) ----------------
def vatios(nivel, base, maximo=30):
    """«+3» = tres sobre la base; «25» = esos vatios. None: sin impulso (nada que subir)."""
    w = base + int(nivel[1:]) if nivel.startswith("+") else int(nivel)
    w = min(maximo, w)
    return w if w > base else None


def resumen(valores, lento=250):
    v = sorted(valores)
    return {"n": len(v), "mediana": v[len(v) // 2], "p75": v[len(v) * 3 // 4], "lentas": sum(x > lento for x in v)} if v else {"n": 0}


# ---------------- en el equipo ----------------
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--niveles", default="+0,+3,+6,25,30")
    ap.add_argument("--bases", default="10,15")
    ap.add_argument("--veces", type=int, default=12)
    a = ap.parse_args()
    if os.path.exists(os.path.expanduser("~/.qam-nav-stop")):
        raise SystemExit("PARADO: existe ~/.qam-nav-stop")
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit(0))
    antes = tdp.call("state")
    if not antes.get("boosts"):
        raise SystemExit("hace falta el servicio de potencia propio (service/instalar-tdp.sh)")
    niveles, bases = a.niveles.split(","), [int(x) for x in a.bases.split(",")]
    pag, sis, reg = Pagina(), Sistema(), io.StringIO()
    pref = pag.js(f"window.localStorage.getItem('{CLAVE}')")
    pag.js(f"(window.localStorage.setItem('{CLAVE}','off'),true)")
    carpeta = f"{SALIDA}/impulso-{time.strftime('%Y%m%d-%H%M%S')}"
    os.makedirs(carpeta)
    out = {**codigo(), "cuando": time.strftime("%F %R"), "filas": []}
    sis.start()
    try:
        cerrar()
        for base in bases:
            tdp.call("set", watts=base)
            time.sleep(5)
            for carga, args in CARGAS:
                lanzar(pag, f"fija {args} --minutos 30")
                time.sleep(15)
                medidas = {(n, acc): [] for n in niveles for acc, _ in ACCIONES}
                for _ in range(a.veces):
                    for n in random.sample(niveles, len(niveles)):
                        pag.js(CERRAR_PANEL)
                        time.sleep(2.0)
                        w = vatios(n, base, antes.get("max", 30))
                        if w:
                            tdp.call("boost", watts=w)
                            time.sleep(0.05)
                        for acc, orden in ACCIONES:
                            p = Prueba(pag, sis, reg)
                            p.medir(acc, orden, {}, 1.2)
                            medidas[(n, acc)].append(p.parones.get(acc, [0])[-1])
                        tdp.call("boost")
                out["filas"] += [{"base": base, "carga": carga, "nivel": n, "accion": acc, "ms": v, **resumen(v)} for (n, acc), v in medidas.items()]
                with open(f"{carpeta}/datos.json", "w") as f:
                    json.dump(out, f, ensure_ascii=False)
                print("hecho", base, "W ·", carga, flush=True)
                cerrar()
    finally:
        tdp.call("boost")
        for orden in (PARAR, CERRAR_PANEL):
            pag.js(orden)
        cerrar()
        pag.js(f"(window.localStorage.removeItem('{CLAVE}'),true)" if pref is None else f"(window.localStorage.setItem('{CLAVE}',{json.dumps(pref)}),true)")
        tdp.call("set", watts=antes.get("global_watts") or 15)
        time.sleep(3)
        sis.vivo = False
        print("devuelto:", _leer(PL1).strip(), "W")
        print("datos:", f"{carpeta}/datos.json")
    for x in out["filas"]:
        print(f"{x['base']} W · {x['carga']:18} · {x['accion']:15} · {x['nivel']:>3}: mediana {x['mediana']:4} p75 {x['p75']:4} lentas {x['lentas']}/{x['n']}")


if __name__ == "__main__":
    main()
