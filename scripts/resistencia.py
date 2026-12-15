#!/usr/bin/env python3
"""Prueba larga con el benchmark propio: imita tipos de juego mientras usa los menús solo, cambia potencia y límite de FPS
y apunta todo lo que falle (pantallas que no abren o no cierran, errores de la interfaz, fugas, parones, temperatura).

  resistencia.py --minutos 30                      condiciones por defecto: 15 W, 40 y 60 FPS
  resistencia.py --minutos 90 --vatios 10,15,25    varias potencias (con Panel de Control; al acabar vuelve la tuya)

No toques la consola mientras corre (B en el benchmark lo para). No abre chats (marcaría mensajes como leídos) ni escribe nada.
Deja ~/qam-tirones/resistencia-<fecha>/ con registro.jsonl e informe.md."""
import argparse, glob, json, os, random, signal, subprocess, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tirones import (CERRAR_PANEL, DOC, MENU, NATIVO, OBSERVAR, PARAR, RECOGER, SALIDA, Pagina, Sistema, _leer, informe,
                     limite_leer, limite_poner)
from carga import TIPOS, Sensores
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


def extremos(serie, parte=4):
    """Media del primer y del último cuarto de la serie. La primera y la última medida solas engañan:
    la memoria de Steam baila ±200 MB y en la pasada de 4 h pareció subir 65 MB cuando la media por hora no cambió."""
    n = max(1, len(serie) // parte)
    return round(sum(serie[:n]) / n), round(sum(serie[-n:]) / n)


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


def tipo_en(minuto, bloque, tipos=("bajo", "medio", "alto")):
    """Qué tipo de juego toca en este minuto: rota cada `bloque` minutos. Puro."""
    return tipos[int(minuto // bloque) % len(tipos)]


def salud_benchmark(vivo, ahora, fps_tope, margen=12):
    """¿El benchmark hace lo que debe? `vivo` = carga-vivo.json. → None si bien, o (gravedad, texto).
    «atascado»: no escribe desde hace `margen` s (se colgó). «lento»: va a menos de la mitad de los FPS de su tipo. Puro."""
    if not vivo:
        return ("atascado", "no hay lectura del benchmark")
    edad = ahora - vivo.get("t", 0)
    if edad > margen:
        return ("atascado", f"el benchmark no se mueve desde hace {edad:.0f} s")
    if not vivo.get("pausa") and fps_tope and vivo.get("fps", 0) < fps_tope * 0.5:
        return ("lento", f"va a {vivo.get('fps')} FPS de {fps_tope}")
    return None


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
        self.fallos, self.parones, self.por_tipo, self.avisos_ = {}, {}, {}, []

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
            if ctx.get("juego"):
                self.por_tipo.setdefault(ctx["juego"], {}).setdefault(nombre, []).append(round(peor["dur"]))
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
    lineas += ["", "## Salud (media del primer cuarto → media del último cuarto, cambio por vuelta)"]
    lineas += [f"- {k}: {extremos(v)[0]} → {extremos(v)[1]} ({fugas[k]:+})" for k, v in series.items() if v]
    if p.por_tipo:
        tipos = [t for t in TIPOS if t in p.por_tipo]
        lineas += ["", "## Por tipo de juego (mediana del peor parón, ms)", "| Acción | " + " | ".join(tipos) + " |", "|---" * (len(tipos) + 1) + "|"]
        for k in sorted(p.parones, key=lambda x: -max(p.parones[x])):
            m = lambda t: sorted(p.por_tipo[t][k])[len(p.por_tipo[t][k]) // 2] if k in p.por_tipo[t] else "—"
            lineas.append(f"| {k} | " + " | ".join(str(m(t)) for t in tipos) + " |")
    if p.avisos_:
        lineas += ["", "## Avisos de la prueba"] + [f"- {x}" for x in p.avisos_[-40:]]
    with open(f"{carpeta}/informe.md", "w") as f:
        f.write("\n".join(lineas) + "\n")
    return lineas


VIVO = f"{SALIDA}/carga-vivo.json"


def aviso(p, texto):
    """Algo raro que no es un fallo del panel: queda en el informe y sale con ALERTA para quien vigila."""
    p.avisos_.append(f"{time.strftime('%T')} {texto}")
    p.apunta("aviso", texto=texto)
    print("ALERTA:", texto, flush=True)


def enfriar(limite=70, espera=900):
    """Espera a que la gráfica y la CPU bajen de `limite` °C (hasta `espera` s)."""
    s, fin = Sensores(), time.time() + espera
    while time.time() < fin:
        v = s.leer()
        if max(v.get("temp_gpu") or 0, v.get("temp_cpu") or 0) < limite:
            return
        time.sleep(10)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--minutos", type=float, default=30)
    ap.add_argument("--vatios", default="", help="p. ej. 10,15,25; vacío: no tocar la potencia")
    ap.add_argument("--limites", default="40,60")
    ap.add_argument("--juego", action="store_true", help="el benchmark imita juegos (bajo, medio, alto), no las escenas en bucle")
    ap.add_argument("--bloque", type=float, default=20, help="con --juego: minutos de cada tipo antes de cambiar")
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
    tipo_vivo, rotando = None, False
    registro = open(f"{carpeta}/registro.jsonl", "a")
    p = Prueba(pag, sis, registro)
    try:
        cerrar()
        if vatios:
            pdc(pag, "set_tdp_control_enabled", True)
        fin = time.time() + a.minutos * 60
        while time.time() < fin:
            w, fps = conds[vueltas % len(conds)]
            tipo = tipo_en((time.time() - t0) / 60, a.bloque) if a.juego else None
            if tipo and procesos() and tipo != tipo_vivo:  # toca otro tipo: se cierra a propósito y se lanza el siguiente
                cerrar()
                rotando = True
            if not procesos():
                ultimo = glob.glob(f"{SALIDA}/carga-*.json")
                recien = _leer(max(ultimo, key=os.path.getmtime)) if ultimo else ""
                if vueltas and not rotando and '"cerrado por la persona"' in recien:
                    print("parado: cerraste el benchmark")
                    break
                if '"parado": "temperatura' in recien and not rotando:
                    aviso(p, "el benchmark paró por temperatura: se espera a que baje de 70 °C")
                    enfriar()
                elif vueltas and not rotando:
                    p.exige(False, "el benchmark se cerró solo", {"vuelta": vueltas})
                    aviso(p, "el benchmark se cerró solo: se lanza otra vez")
                rotando = False
                if a.juego:
                    semilla, tipo_vivo = random.randrange(1, 100000), tipo
                    p.apunta("bloque", juego=tipo, semilla=semilla)
                    print(f"benchmark: {tipo}, semilla {semilla}", flush=True)
                    lanzar(pag, f"juego --tipo {tipo} --semilla {semilla} --minutos {int(a.bloque) + 3}")
                else:
                    lanzar(pag, f"escenas --minutos {int(a.minutos) + 5} --segundos 45")
                time.sleep(15)
            mal = salud_benchmark(json.loads(_leer(VIVO) or "{}"), time.time(), TIPOS[tipo_vivo]["fps"] if a.juego and tipo_vivo else 0)
            if mal:
                aviso(p, mal[1])
                if mal[0] == "atascado":  # se cuelga: se mata a la fuerza y la vuelta siguiente lo relanza
                    p.exige(False, "el benchmark se atascó", {"vuelta": vueltas})
                    cerrar()
                    rotando = True
                    continue
            if w:
                potencia(pag, w)
            limite_poner(pag, fps)
            time.sleep(3)
            ctx = {"vuelta": vueltas, "vatios": w or _leer(PL1).strip(), "fps": fps, **({"juego": tipo_vivo} if a.juego else {})}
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
            if a.juego and vueltas % 10 == 0:  # una lectura de lo que pesa el juego en este momento, para el informe
                v = Sensores().leer()
                p.apunta("sensores", juego=tipo_vivo, **{k: v.get(k) for k in ("gpu", "cpu_pct", "watts", "temp_gpu", "temp_cpu", "ram_libre_mb", "disco_mb_s")})
            print(f"vuelta {vueltas} · {int((fin - time.time()) / 60)} min · fallos {sum(p.fallos.values())} · errores {sum(errores.values())} · {salud}", flush=True)
    finally:
        def seguro(f, *a):
            """Cada paso de la limpieza se intenta aunque otro falle (Steam puede no contestar tras una suspensión)."""
            try:
                f(*a)
            except Exception as e:
                print("ALERTA: limpieza,", getattr(f, "__name__", "paso"), "falló:", e, flush=True)
        cerrar()  # primero el benchmark: es lo que no puede quedarse vivo
        for orden in (PARAR, CERRAR_PANEL, "(DFL.Navigation.CloseSideMenus(),true)"):
            seguro(pag.js, orden)
        if vatios:
            seguro(potencia, pag, int(antes_pl1))
            seguro(pdc, pag, "set_tdp_control_enabled", bool(antes_pdc["control"]))
        seguro(limite_poner, pag, antes_fps[0], antes_fps[1])
        sis.vivo = False
        print("devuelto:", {"fps": limite_leer(pag), "pl1": _leer(PL1).strip()})
        print("informe:", f"{carpeta}/informe.md")


if __name__ == "__main__":
    main()
