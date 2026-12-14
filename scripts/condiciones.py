#!/usr/bin/env python3
"""Mide los menús en situaciones difíciles: cuánto tardan y cómo está la consola en ese momento.

  condiciones.py                               todas las situaciones, con tu potencia actual
  condiciones.py --vatios 10                   a 10 W (al acabar vuelve la tuya)
  condiciones.py --solo juego --temas libreta,clasico --vatios 10     con y sin el tema, misma carga (orden ABBA)

No toques la consola mientras corre (B en el benchmark para esa situación; Ctrl+C lo para todo y deja todo como estaba).
No abre chats ni escribe nada. Deja ~/qam-tirones/condiciones-<fecha>/datos.json (lo enseña panel.py)."""
import argparse, json, os, signal, statistics, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carga import Sensores
from matriz import PL1, cerrar, lanzar, pdc, potencia
from resistencia import Prueba, codigo
from tirones import CERRAR_PANEL, MENU, NATIVO, PARAR, SALIDA, Pagina, Sistema, _leer

# (id, nombre, opciones del benchmark o None, segundos de calentamiento)
CONDICIONES = (
    ("reposo", "sin juego", None, 5),
    ("juego", "juego medio", "--nivel 90 --cpu 2 --memoria 768", 15),
    ("grafica", "gráfica al límite", "--nivel 320 --memoria 1024", 15),
    ("cpu", "procesador muy cargado", "--nivel 50 --cpu 12", 15),
    ("llena", "memoria muy llena", "--nivel 50 --llenar 1500", 30),
    ("copias", "memoria en movimiento", "--nivel 50 --copiar 4", 15),
    ("calor", "calor sostenido (25 W)", "--nivel 320 --cpu 8", 150),
    ("todo", "todo a la vez", "--nivel 320 --cpu 10 --llenar 1800 --copiar 2 --memoria 1536", 40),
)
ACCIONES = (
    ("abrir panel", "window.__qamRail.cmd('abrir').then(()=>true)", 1.5),
    ("sección themes", "(window.__qamRailUI?.go('themes'),true)", 1.2),
    ("sección apps", "(window.__qamRailUI?.go('apps'),true)", 1.2),
    ("cerrar panel", CERRAR_PANEL, 1.0),
    ("QAM de Steam", NATIVO, 1.5),
    ("cerrar QAM de Steam", "(DFL.Navigation.CloseSideMenus(),true)", 1.0),
    ("búsqueda", "(DFL.Navigation.Navigate('/search'),true)", 2.0),
    ("biblioteca", "(DFL.Navigation.Navigate('/library/home'),true)", 2.0),
    ("menú izquierdo", f"({MENU}.OpenMainMenu(),true)", 1.5),
    ("cerrar menú izquierdo", "(DFL.Navigation.CloseSideMenus(),true)", 1.0),
)
SISTEMA = {"temp_cpu": max, "temp_gpu": max, "ram_libre_mb": min, "swap_mb": max, "watts": statistics.mean, "mhz": statistics.mean,
           "gpu": statistics.mean, "vent_rpm": max, "fps": statistics.mean}


PROPIOS = {"calor": 25}  # a 15 W la consola no pasa de ~60 °C: el calor se mide con más potencia


# ---------------- puro (probado en tests/py/test_condiciones.py) ----------------
def orden_temas(temas, bloque):
    """ABBA: el que va primero se alterna, para que el calentamiento no favorezca a ninguno."""
    return list(temas) if bloque % 2 == 0 else list(reversed(temas))


def resumir_sistema(lecturas):
    out = {}
    for k, f in SISTEMA.items():
        v = [x[k] for x in lecturas if x.get(k) is not None]
        if v:
            out[k] = round(f(v))
    return out


# ---------------- en el equipo ----------------
def tema(pag, skin=None):
    orden = json.dumps({"skin": skin}) if skin else ""
    return json.loads(pag.js(f"JSON.stringify(window.__qamRail.prefs?.({orden})??{{}})") or "{}")


def fps_vivo():
    try:
        d = json.loads(_leer(f"{SALIDA}/carga-vivo.json"))
        return d["fps"] if time.time() - d["t"] < 5 else None
    except (ValueError, KeyError):
        return None


def medir_todo(p, sensores, veces, ctx, acciones, lecturas):
    for _ in range(veces):
        for nombre, orden, espera in ACCIONES:
            antes = len(p.parones.get(nombre, []))
            p.medir(nombre, orden, ctx, espera)
            # Sin parón (ningún fotograma largo) también es un dato: cuenta como 0.
            acciones.setdefault(nombre, []).append(p.parones[nombre][-1] if len(p.parones.get(nombre, [])) > antes else 0)
            lecturas.append({**sensores.leer(), "fps": fps_vivo()})


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--vatios", type=int, default=0)
    ap.add_argument("--veces", type=int, default=4, help="repeticiones de cada acción por situación (y por tema)")
    ap.add_argument("--solo", default="", help="ids separados por comas")
    ap.add_argument("--temas", default="", help="p. ej. libreta,clasico")
    a = ap.parse_args()
    if os.path.exists(os.path.expanduser("~/.qam-nav-stop")):
        raise SystemExit("PARADO: existe ~/.qam-nav-stop")
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit(0))
    pag, sis, sensores = Pagina(), Sistema(), Sensores()
    temas = [t for t in a.temas.split(",") if t]
    skin_antes = tema(pag).get("skin") if temas else None
    if temas and skin_antes is None:
        raise SystemExit("esta versión del plugin no deja cambiar el tema (hace falta dev.230)")
    carpeta = f"{SALIDA}/condiciones-{time.strftime('%Y%m%d-%H%M%S')}"
    os.makedirs(carpeta)
    antes_pl1 = _leer(PL1).strip()
    toca_potencia = bool(a.vatios) or any(c in PROPIOS for c in ([x for x in a.solo.split(",") if x] or [c[0] for c in CONDICIONES]))
    antes_pdc = pdc(pag, "get_tdp_state") if toca_potencia else None
    with open(f"{carpeta}/antes.json", "w") as f:
        json.dump({"tema": skin_antes, "pl1": antes_pl1, "pdc": antes_pdc}, f)
    sis.start()
    elegidas = [c for c in CONDICIONES if not a.solo or c[0] in a.solo.split(",")]
    out = {**codigo(), "cuando": time.strftime("%F %R"), "vatios": a.vatios or int(antes_pl1), "condiciones": []}
    registro = open(f"{carpeta}/registro.jsonl", "a")
    try:
        cerrar()
        if toca_potencia:
            pdc(pag, "set_tdp_control_enabled", True)
        for i, (cid, nombre, opciones, calentar) in enumerate(elegidas):
            w = a.vatios or PROPIOS.get(cid)
            if w:
                potencia(pag, w)
            elif toca_potencia:
                potencia(pag, int(antes_pl1))
            if opciones:
                lanzar(pag, f"fija {opciones} --minutos 20")
            time.sleep(calentar)
            filas = {t: ({}, []) for t in (temas or [""])}
            bloques = 2 if temas else 1
            for b in range(bloques):
                for t in orden_temas(list(filas), b):
                    if t:
                        tema(pag, t)
                        time.sleep(4)
                    p = Prueba(pag, sis, registro)
                    medir_todo(p, sensores, max(1, a.veces // bloques), {"situacion": cid, "tema": t}, *filas[t])
            vivo = not opciones or fps_vivo() is not None
            for t, (acciones, lecturas) in filas.items():
                out["condiciones"].append({"id": cid, "nombre": nombre, "tema": t, "completa": vivo, "vatios": w or int(antes_pl1), "acciones": acciones,
                                           "sistema": resumir_sistema(lecturas)})
            with open(f"{carpeta}/datos.json", "w") as f:
                json.dump(out, f, ensure_ascii=False, indent=1)
            print(f"{i + 1}/{len(elegidas)} {nombre}{'' if vivo else ' (el benchmark se paró)'}: "
                  f"{resumir_sistema([x for _, l in filas.values() for x in l])}", flush=True)
            cerrar()
    finally:
        for orden in (PARAR, CERRAR_PANEL, "(DFL.Navigation.CloseSideMenus(),true)", "(DFL.Navigation.Navigate('/library/home'),true)"):
            pag.js(orden)
        cerrar()
        if skin_antes:
            tema(pag, skin_antes)
        if toca_potencia:
            potencia(pag, int(antes_pl1))
            pdc(pag, "set_tdp_control_enabled", bool(antes_pdc["control"]))
        sis.vivo = False
        print("devuelto:", {"tema": skin_antes, "pl1": _leer(PL1).strip()})
        print("datos:", f"{carpeta}/datos.json")


if __name__ == "__main__":
    main()
