#!/usr/bin/env python3
"""Prueba larga con el benchmark propio: imita tipos de juego mientras usa los menús solo, cambia potencia y límite de FPS
y apunta todo lo que falle (pantallas que no abren o no cierran, errores de la interfaz, fugas, parones, temperatura).

  resistencia.py --minutos 30                      condiciones por defecto: 15 W, 40 y 60 FPS
  resistencia.py --minutos 90 --vatios 10,15,25    varias potencias (con Panel de Control; al acabar vuelve la tuya)

No toques la consola mientras corre (B en el benchmark lo para). No abre chats (marcaría mensajes como leídos) ni escribe nada.
Deja ~/qam-tirones/resistencia-<fecha>/ con registro.jsonl e informe.md."""
import argparse, glob, json, os, signal, subprocess, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tirones import (CERRAR_PANEL, DOC, MENU, NATIVO, OBSERVAR, PARAR, RECOGER, SALIDA, Pagina, Sistema, _leer, informe,
                     limite_leer, limite_poner)
from matriz import PL1, cerrar, lanzar, pdc, potencia, procesos

AJUSTES = os.path.expanduser("~/homebrew/settings/qam-rail-dev")
SECCIONES = ("home", "energy", "display", "connect", "apps", "social", "themes", "more")
SALUD = """JSON.stringify((()=>{const d=%s;return {arboles:DFL.getGamepadNavigationTrees().length,nodos:d.getElementsByTagName('*').length,
hojas:d.querySelectorAll('style[id^=qam-rail]').length}})())""" % DOC
ESTADO = """JSON.stringify((()=>{const d=%s,r=d.querySelector('[data-qrail-root]');return {panel:!!r,
titulos:r?[...r.querySelectorAll('[data-qr-title]')].filter(e=>e.getClientRects().length).map(e=>e.textContent):[],
ruta:SteamUIStore.WindowStore.GamepadUIMainWindowInstance.m_history.location.pathname,caja:!!d.querySelector('input'),
columna:!!d.querySelector('[data-qr-column]')}})())""" % DOC


# ---------------- puro (probado en tests/py/test_resistencia.py) ----------------
def crecimiento(serie):
    """Cuánto sube por vuelta (pendiente), sin contar la primera: al principio todo carga cosas."""
    v = serie[1:]
    if len(v) < 3:
        return 0.0
    mx, my = (len(v) - 1) / 2, sum(v) / len(v)
    den = sum((i - mx) ** 2 for i in range(len(v)))
    return round(sum((i - mx) * (y - my) for i, y in enumerate(v)) / den, 2)


def errores_nuevos(lineas, desde):
    """Cuenta los errores de la interfaz apuntados en timeline.log a partir de `desde` (segundos)."""
    out = {}
    for x in lineas:
        try:
            d = json.loads(x)
        except ValueError:
            continue
        ev = str(d.get("ev", ""))
        if d.get("t", 0) >= desde and ev.startswith("ui.js."):
            clave = f"{ev}: {str(d.get('msg', ''))[:100]} ({d.get('archivo', d.get('src', ''))}:{d.get('linea', d.get('line', ''))})"
            out[clave] = out.get(clave, 0) + 1
    return out


def veredicto(fallos, errores, fugas):
    """Qué merece arreglarse, lo peor primero."""
    out = [f"error de interfaz ×{n}: {k}" for k, n in sorted(errores.items(), key=lambda p: -p[1])]
    out += [f"fallo ×{n}: {k}" for k, n in sorted(fallos.items(), key=lambda p: -p[1])]
    limites = {"arboles": 0.5, "nodos": 40.0, "memoria_mb": 8.0}
    out += [f"crece sin parar: {k} (+{v} por vuelta)" for k, v in fugas.items() if v > limites.get(k, 0)]
    return out or ["sin fallos detectados en lo recorrido"]


# ---------------- en el equipo ----------------
def codigo():
    """Qué código se está midiendo: la versión instalada y el commit del repositorio."""
    try:
        version = json.loads(_leer(os.path.expanduser("~/homebrew/plugins/qam-rail-dev/package.json")))["version"]
    except (ValueError, KeyError):
        version = ""
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    git = subprocess.run(["git", "-C", raiz, "log", "-1", "--format=%h"], capture_output=True, text=True)
    # «nativo»: el «QAM de Steam» es el de Steam. Antes de esto, esa medida era en realidad nuestro panel.
    return {"version": version.split("-")[-1], "commit": git.stdout.strip(), "nativo": True}


def memoria_steam():
    total = 0
    for p in glob.glob("/proc/[0-9]*"):
        if _leer(f"{p}/comm").startswith("steamwebhelper"):
            for linea in _leer(f"{p}/status").splitlines():
                if linea.startswith("VmRSS:"):
                    total += int(linea.split()[1])
    return total // 1024


class Prueba:
    def __init__(self, pag, sis, registro):
        self.pag, self.sis, self.reg = pag, sis, registro
        self.fallos, self.parones = {}, {}

    def apunta(self, tipo, **datos):
        self.reg.write(json.dumps({"hora": time.strftime("%T"), "tipo": tipo, **datos}, ensure_ascii=False) + "\n")
        self.reg.flush()

    def exige(self, bien, que, ctx):
        if not bien:
            self.fallos[que] = self.fallos.get(que, 0) + 1
            self.apunta("fallo", que=que, **ctx)

    def estado(self):
        return json.loads(self.pag.js(ESTADO) or "{}")

    def medir(self, nombre, orden, ctx, espera=1.5):
        self.pag.js(OBSERVAR)
        time.sleep(0.3)
        self.pag.js(RECOGER)
        self.pag.js(orden)
        time.sleep(espera)
        r = self.pag.js(RECOGER) or {"parones": [], "loafs": []}
        self.pag.js(PARAR)
        inf = informe(r["parones"], r["loafs"], self.sis.muestras)
        peor = max(inf, key=lambda p: p["dur"], default=None)
        if peor:
            self.parones.setdefault(nombre, []).append(round(peor["dur"]))
            if peor["dur"] > 250:
                self.apunta("parón", que=nombre, ms=round(peor["dur"]), causa=peor["causa"], script=peor.get("script", ""), script_ms=peor.get("script_ms", 0), **ctx)

    def vuelta(self, ctx):
        self.medir("abrir panel", "window.__qamRail.cmd('abrir').then(()=>true)", ctx)
        self.exige(self.estado().get("panel"), "el panel no abre", ctx)
        vistos = set()
        for s in SECCIONES:
            self.medir(f"sección {s}", f"(window.__qamRailUI?.go('{s}'),true)", ctx, 1.0)
            e = self.estado()
            self.exige(e.get("panel"), f"el panel se cierra solo en {s}", ctx)
            vistos.update(e.get("titulos", []))
        self.exige(len(vistos) >= len(SECCIONES) - 1, "hay secciones que no muestran su título", {**ctx, "vistos": sorted(vistos)})
        self.medir("cerrar panel", CERRAR_PANEL, ctx)
        self.exige(not self.estado().get("panel"), "el panel no cierra", ctx)
        for nombre, abrir in (("menú izquierdo", f"({MENU}.OpenMainMenu(),true)"), ("QAM de Steam", NATIVO)):
            self.medir(nombre, abrir, ctx)
            self.medir(f"cerrar {nombre}", "(DFL.Navigation.CloseSideMenus(),true)", ctx, 1.0)
        self.medir("búsqueda", "(DFL.Navigation.Navigate('/search'),true)", ctx, 2.0)
        e = self.estado()
        self.exige(e.get("ruta") == "/search" and e.get("caja"), "la búsqueda no muestra su caja", ctx)
        self.medir("biblioteca", "(DFL.Navigation.Navigate('/library/home'),true)", ctx, 2.0)
        self.exige(self.estado().get("ruta") == "/library/home", "no vuelve a la biblioteca", ctx)


def informe_md(carpeta, minutos, vueltas, conds, p, errores, series):
    fugas = {k: crecimiento(v) for k, v in series.items()}
    lineas = [f"# Prueba de resistencia · {time.strftime('%F %R')}", "",
              f"{minutos:.0f} min · {vueltas} vueltas · condiciones: {', '.join(conds)}", "", "## Qué arreglar"]
    lineas += [f"- {x}" for x in veredicto(p.fallos, errores, fugas)]
    lineas += ["", "## Parones por acción (ms)", "| Acción | veces con parón | mediana | peor |", "|---|---|---|---|"]
    for k, v in sorted(p.parones.items(), key=lambda x: -max(x[1])):
        lineas.append(f"| {k} | {len(v)} | {sorted(v)[len(v) // 2]} | {max(v)} |")
    lineas += ["", "## Salud (primera → última vuelta, cambio por vuelta)"]
    lineas += [f"- {k}: {v[0]} → {v[-1]} ({fugas[k]:+})" for k, v in series.items() if v]
    with open(f"{carpeta}/informe.md", "w") as f:
        f.write("\n".join(lineas) + "\n")
    return lineas


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--minutos", type=float, default=30)
    ap.add_argument("--vatios", default="", help="p. ej. 10,15,25; vacío: no tocar la potencia")
    ap.add_argument("--limites", default="40,60")
    a = ap.parse_args()
    if os.path.exists(os.path.expanduser("~/.qam-nav-stop")):
        raise SystemExit("PARADO: existe ~/.qam-nav-stop")
    vatios = [int(x) for x in a.vatios.split(",") if x]
    limites = [int(x) for x in a.limites.split(",")]
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit(0))
    carpeta = f"{SALIDA}/resistencia-{time.strftime('%Y%m%d-%H%M%S')}"
    os.makedirs(carpeta)
    with open(f"{carpeta}/meta.json", "w") as f:
        json.dump(codigo(), f)
    pag = Pagina()
    antes_fps, antes_pl1 = limite_leer(pag), _leer(PL1).strip()
    antes_pdc = pdc(pag, "get_tdp_state") if vatios else None
    with open(f"{carpeta}/antes.json", "w") as f:
        json.dump({"fps": antes_fps, "pl1": antes_pl1, "pdc": antes_pdc}, f)
    sis = Sistema()
    sis.start()
    conds = [(w, l) for w in (vatios or [None]) for l in limites]
    series, errores, vueltas, t0 = {k: [] for k in ("arboles", "nodos", "memoria_mb", "hojas")}, {}, 0, time.time()
    registro = open(f"{carpeta}/registro.jsonl", "a")
    p = Prueba(pag, sis, registro)
    try:
        cerrar()
        if vatios:
            pdc(pag, "set_tdp_control_enabled", True)
        fin = time.time() + a.minutos * 60
        while time.time() < fin:
            w, fps = conds[vueltas % len(conds)]
            if not procesos():
                if vueltas and '"cerrado por la persona"' in _leer(max(glob.glob(f"{SALIDA}/carga-*.json"), key=os.path.getmtime)):
                    print("parado: cerraste el benchmark")
                    break
                if vueltas:
                    p.exige(False, "el benchmark se cerró solo", {"vuelta": vueltas})
                lanzar(pag, f"escenas --minutos {int(a.minutos) + 5} --segundos 45")
                time.sleep(15)
            if w:
                potencia(pag, w)
            limite_poner(pag, fps)
            time.sleep(3)
            ctx = {"vuelta": vueltas, "vatios": w or _leer(PL1).strip(), "fps": fps}
            p.vuelta(ctx)
            salud = {**json.loads(pag.js(SALUD) or "{}"), "memoria_mb": memoria_steam()}
            for k in series:
                if k in salud:
                    series[k].append(salud[k])
            p.apunta("salud", **salud, **ctx)
            p.exige(_leer(f"{AJUSTES}/arranques-sin-confirmar").strip() in ("", "0"), "el plugin cuenta arranques sin confirmar", ctx)
            errores = errores_nuevos(_leer(f"{AJUSTES}/timeline.log").splitlines(), t0)
            vueltas += 1
            informe_md(carpeta, (time.time() - t0) / 60, vueltas, [f"{w or 'actual'} W/{l} FPS" for w, l in conds], p, errores, series)
            print(f"vuelta {vueltas} · {int((fin - time.time()) / 60)} min · fallos {sum(p.fallos.values())} · errores {sum(errores.values())} · {salud}", flush=True)
    finally:
        for orden in (PARAR, CERRAR_PANEL, "(DFL.Navigation.CloseSideMenus(),true)"):
            pag.js(orden)
        cerrar()
        if vatios:
            potencia(pag, int(antes_pl1))
            pdc(pag, "set_tdp_control_enabled", bool(antes_pdc["control"]))
        limite_poner(pag, antes_fps[0], antes_fps[1])
        sis.vivo = False
        print("devuelto:", {"fps": limite_leer(pag), "pl1": _leer(PL1).strip()})
        print("informe:", f"{carpeta}/informe.md")


if __name__ == "__main__":
    main()
