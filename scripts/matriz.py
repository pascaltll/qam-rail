#!/usr/bin/env python3
"""Test completo: para cada potencia, rampa del benchmark propio y menús encima de una carga fija a varios límites de FPS.

  matriz.py [--vatios 10,15,25] [--limites 60,40,30] [--veces 8] [--nivel 220]

Cambia la potencia con Panel de Control y abre juego y menús solo (no tocar la consola). Al acabar, o si se corta,
devuelve potencia, control de Panel de Control y límite de FPS. Datos en ~/qam-tirones/matriz-<fecha>/."""
import argparse, csv, glob, json, os, re, shutil, signal, subprocess, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tirones import SALIDA, Pagina, Sistema, _leer, estudio_fps, filas_resumen, limite_leer, limite_poner, tabla  # noqa: E402

CARGA = os.path.abspath(os.path.join(os.path.dirname(__file__), "carga.py"))
PL1 = "/sys/class/firmware-attributes/asus-armoury/attributes/ppt_pl1_spl/current_value"
PDC = """(async()=>{const r=await Promise.race([DeckyBackend.call('loader/call_plugin_method','Panel de Control',...%s),new Promise((_,n)=>setTimeout(()=>n(new Error('sin respuesta')),15000))]);
const x=r?.result??r;return JSON.stringify(typeof x==='object'&&x?{watts:x.watts,control:x.tdp_control_enabled}:x)})()"""
LANZAR = """(async()=>{const a=appStore.allApps.find(x=>x.display_name==='QAM Benchmark');if(!a)return null;SteamClient.Apps.SetShortcutLaunchOptions(a.appid,%s);
await new Promise(r=>setTimeout(r,1500));const o=appStore.GetAppOverviewByAppID(a.appid);SteamClient.Apps.RunGame(o.gameid??o.m_gameid,'',-1,100);return a.appid})()"""


def pdc(pag, *args):
    r = pag.js(PDC % json.dumps(list(args)))
    return json.loads(r) if isinstance(r, str) else r


def procesos():
    out = []
    for d in glob.glob("/proc/[0-9]*"):
        c = _leer(f"{d}/cmdline").split("\0")
        if len(c) > 2 and "python" in os.path.basename(c[0]) and c[1] == CARGA:
            out.append(int(d[6:]))
    return out


def esperar(cond, segundos):
    fin = time.time() + segundos
    while time.time() < fin:
        if cond():
            return True
        time.sleep(1)
    return False


def lanzar(pag, opciones):
    if procesos():
        raise SystemExit("ya hay un benchmark en marcha: no se lanza otro encima")
    if pag.js(LANZAR % json.dumps(f"{CARGA} {opciones}")) is None:
        raise SystemExit("falta el acceso «QAM Benchmark» en la biblioteca")
    if not esperar(procesos, 40):
        raise SystemExit("el benchmark no arrancó (ver ~/qam-tirones/carga.log)")
    if not coincide(_leer(f"/proc/{procesos()[0]}/cmdline"), opciones):
        raise SystemExit("arrancó un benchmark distinto del pedido")


def coincide(cmdline, opciones):
    """¿La línea de órdenes del proceso lleva las opciones pedidas, en orden? (puro, probado)"""
    return " ".join(cmdline.rstrip("\0").split("\0")).endswith(opciones)


def _hijos(pid):
    out = []
    for d in glob.glob("/proc/[0-9]*"):
        try:
            if _leer(f"{d}/stat").rsplit(")", 1)[1].split()[1] == str(pid):
                out.append(int(d[6:]))
        except (OSError, IndexError):
            pass
    return out


def cerrar():
    """Cierra el benchmark; si en 10 s no cae, a la fuerza (con sus hijos: si no, quedan huérfanos)."""
    vivos = procesos()
    hijos = [h for p in vivos for h in _hijos(p)]
    for p in vivos:
        os.kill(p, signal.SIGTERM)
    if not esperar(lambda: not procesos(), 10):
        for p in procesos() + hijos:
            try:
                os.kill(p, signal.SIGKILL)
            except OSError:
                pass
        print("el benchmark no cerró con la señal normal: se terminó a la fuerza", flush=True)
    esperar(lambda: not procesos(), 20)
    time.sleep(8)


def potencia(pag, w):
    pdc(pag, "set_tdp_watts", w, "global")
    ok = esperar(lambda: _leer(PL1).strip() == str(w), 10)
    time.sleep(5)
    return ok


def progreso(texto, restan):
    """Lo lee carga.py para el rótulo en pantalla; también queda en progreso.txt."""
    with open(f"{SALIDA}/progreso.json", "w") as f:
        json.dump({"texto": texto, "fin": time.time() + restan}, f)
    with open(f"{SALIDA}/progreso.txt", "a") as f:
        f.write(f"{time.strftime('%T')} {texto} · faltan unos {max(1, round(restan / 60))} min\n")


def guardar_csv(ruta, filas):
    claves = list(dict.fromkeys(k for f in filas for k in f))
    with open(ruta, "w", newline="") as f:
        w = csv.DictWriter(f, claves)
        w.writeheader()
        w.writerows(filas)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--vatios", default="10,15,25")
    ap.add_argument("--limites", default="60,40,30")
    ap.add_argument("--veces", type=int, default=8)
    ap.add_argument("--nivel", type=int, default=220)
    ap.add_argument("--final", type=int, default=0, help="potencia que queda al acabar (0 = la que había)")
    ap.add_argument("--solo-rampa", action="store_true")
    a = ap.parse_args()
    vatios = [int(x) for x in a.vatios.split(",")]
    limites = [int(x) for x in a.limites.split(",")]
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit(0))
    carpeta = f"{SALIDA}/matriz-{time.strftime('%Y%m%d-%H%M%S')}"
    os.makedirs(carpeta)
    pag = Pagina()
    antes_pdc, antes_fps, antes_pl1 = pdc(pag, "get_tdp_state"), limite_leer(pag), _leer(PL1).strip()
    previo = {"pdc": antes_pdc, "fps": antes_fps, "pl1": antes_pl1}
    with open(f"{carpeta}/antes.json", "w") as f:
        json.dump(previo, f)
    print("antes:", previo, flush=True)
    sis = Sistema()
    sis.start()
    rampas, hechos = [], {}
    try:
        cerrar()
        pdc(pag, "set_tdp_control_enabled", True)
        rampa_s, menus_s = 225, 0 if a.solo_rampa else 355  # medido en la tanda del 14-12
        for i, w in enumerate(vatios):
            progreso(f"{w} W ({i + 1} de {len(vatios)})", (len(vatios) - i) * (rampa_s + menus_s))
            hechos[w] = potencia(pag, w)
            print(f"== {w} W (aplicado: {_leer(PL1).strip()} W)", flush=True)
            ya = set(glob.glob(f"{SALIDA}/carga-*.json"))
            lanzar(pag, "rampa --segundos 12")
            if not esperar(lambda: not procesos(), 420):
                raise SystemExit("la rampa no terminó")
            time.sleep(8)
            for r in sorted(set(glob.glob(f"{SALIDA}/carga-*.json")) - ya):
                shutil.copy(r, f"{carpeta}/rampa-{w}w.json")
                d = json.loads(_leer(r))
                rampas += [{"tdp_w_pedido": w, **e} for e in d["escalones"]]
                if d["parado"]:
                    print("rampa parada:", d["parado"])
            guardar_csv(f"{carpeta}/rampas.csv", rampas)
            if a.solo_rampa:
                continue
            progreso(f"{w} W · menús", (len(vatios) - i - 1) * (rampa_s + menus_s) + menus_s)
            potencia(pag, w)  # por si algo la cambió al abrir o cerrar el juego
            lanzar(pag, f"fija --nivel {a.nivel} --minutos 15")
            time.sleep(20)
            with open(f"{carpeta}/menus-{w}w.jsonl", "a") as f:
                estudio_fps(pag, sis, limites, a.veces, f)
            if not procesos():
                print("aviso: la carga se cerró antes de acabar los menús")
            print(f"pl1 al acabar: {_leer(PL1).strip()} W", flush=True)
            cerrar()
    finally:
        cerrar()
        potencia(pag, a.final or int(antes_pl1))
        pdc(pag, "set_tdp_control_enabled", bool(antes_pdc["control"]))
        time.sleep(5)
        limite_poner(pag, antes_fps[0], antes_fps[1])
        time.sleep(8)
        sis.vivo = False
        progreso("terminado", 0)
        os.remove(f"{SALIDA}/progreso.json")
        print("después:", {"pdc": pdc(pag, "get_tdp_state"), "fps": limite_leer(pag), "pl1": _leer(PL1).strip()}, "· potencias aplicadas:", hechos)
        menus = []
        for w in vatios:
            ruta = f"{carpeta}/menus-{w}w.jsonl"
            menus += [{"tdp_w": w, **json.loads(x)} for x in _leer(ruta).splitlines() if x.strip()]
            if os.path.exists(ruta):
                print(f"\n— menús a {w} W")
                tabla(ruta)
        if menus:
            guardar_csv(f"{carpeta}/menus.csv", menus)
        print("datos:", carpeta)


if __name__ == "__main__":
    main()
