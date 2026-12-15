#!/usr/bin/env python3
"""Pasada de resistencia de varias horas que NO depende de esta terminal, de la sesión ni de internet: corre como servicio
de usuario de systemd (el usuario tiene «linger»). Al acabar devuelve tu ajuste, apunta el resultado y, si se pide, suspende.

  pasada_larga.py lanzar [--horas 4] [--bloque 20] [--vatios 10,15,25] [--limites 40,60] [--dormir]
  pasada_larga.py estado                 ¿sigue viva?, última vuelta y alertas
  pasada_larga.py parar                  la para (devuelve potencia y límite de FPS)

Registro: ~/qam-tirones/pasada-larga.log · resultado final: ~/qam-tirones/pasada-larga-fin.json
No toques la consola mientras corre. Despertarla tras suspender: botón de encendido."""
import argparse, json, os, signal, subprocess, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
SALIDA = os.path.expanduser("~/qam-tirones")
LOG, FIN, UNIDAD = f"{SALIDA}/pasada-larga.log", f"{SALIDA}/pasada-larga-fin.json", "qam-pasada-larga"


# ---------------- puro (probado en tests/py/test_pasada_larga.py) ----------------
def orden(horas, bloque, vatios, limites):
    """Los argumentos de resistencia.py para esta pasada."""
    return ["--minutos", str(round(horas * 60)), "--bloque", str(bloque), "--juego", "--vatios", vatios, "--limites", limites]


def dormido_durante(antes, ahora):
    """Segundos que estuvo suspendido el equipo: (boottime − monotonic) ahora menos al empezar. Puro."""
    return round((ahora[0] - ahora[1]) - (antes[0] - antes[1]))


def final(codigo, informe, suspendido_s, restaurado):
    return {"cuando": time.strftime("%F %T"), "salida": codigo, "informe": informe, "suspendido_durante_la_prueba_s": suspendido_s,
            "ajustes_devueltos": restaurado, "terminó_bien": codigo == 0 and restaurado}


# ---------------- en el equipo ----------------
def relojes():
    return time.clock_gettime(time.CLOCK_BOOTTIME), time.clock_gettime(time.CLOCK_MONOTONIC)


def lanzar(a):
    if subprocess.run(["systemctl", "--user", "is-active", "--quiet", UNIDAD]).returncode == 0:
        raise SystemExit("ya hay una pasada larga en marcha (pasada_larga.py estado)")
    os.makedirs(SALIDA, exist_ok=True)
    cmd = ["systemd-run", "--user", f"--unit={UNIDAD}", "--collect", f"--property=StandardOutput=append:{LOG}", f"--property=StandardError=append:{LOG}",
           "--property=KillSignal=SIGTERM", "--property=TimeoutStopSec=120", sys.executable, os.path.abspath(__file__), "correr",
           "--horas", str(a.horas), "--bloque", str(a.bloque), "--vatios", a.vatios, "--limites", a.limites] + (["--dormir"] if a.dormir else [])
    subprocess.run(cmd, check=True)
    print(f"lanzada ({a.horas:g} h{', y luego suspende' if a.dormir else ''}). Estado: python3 scripts/pasada_larga.py estado")


def correr(a):
    """Lo que ejecuta el servicio: la prueba, la limpieza y el final."""
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit(0))
    antes = relojes()
    print(f"{time.strftime('%F %T')} empieza la pasada larga", flush=True)
    hijo = subprocess.Popen([sys.executable, f"{AQUI}/resistencia.py"] + orden(a.horas, a.bloque, a.vatios, a.limites))
    try:
        codigo = hijo.wait()
    except SystemExit:  # nos paran: la prueba devuelve los ajustes al recibir la señal
        hijo.terminate()
        codigo = hijo.wait(timeout=100)
    carpeta = sorted(d for d in os.listdir(SALIDA) if d.startswith("resistencia-"))[-1]
    restaurado = devolver()
    fin = final(codigo, f"{SALIDA}/{carpeta}/informe.md", dormido_durante(antes, relojes()), restaurado)
    with open(FIN, "w") as f:
        json.dump(fin, f, ensure_ascii=False, indent=1)
    print(f"{time.strftime('%F %T')} fin: {fin}", flush=True)
    if a.dormir:
        time.sleep(30)  # que se asiente todo antes de dormir
        from tirones import Pagina
        Pagina().js("(SteamClient.System.SuspendPC(),true)")
        print(f"{time.strftime('%F %T')} suspendida", flush=True)


def devolver():
    """Comprueba que la potencia y el control de Panel de Control quedaron como antes (lo que guardó la prueba) y, si no, lo arregla."""
    from matriz import PL1, pdc
    from tirones import Pagina, _leer
    try:
        carpeta = sorted(d for d in os.listdir(SALIDA) if d.startswith("resistencia-"))[-1]
        antes = json.load(open(f"{SALIDA}/{carpeta}/antes.json"))
        pag = Pagina()
        if (pdc(pag, "get_tdp_state") or {}).get("control") != bool(antes["pdc"]["control"]):
            pdc(pag, "set_tdp_control_enabled", bool(antes["pdc"]["control"]))
            time.sleep(4)
        return _leer(PL1).strip() == str(antes["pl1"]) and (pdc(pag, "get_tdp_state") or {}).get("control") == bool(antes["pdc"]["control"])
    except Exception as e:  # sin Steam o sin datos: se dice, no se inventa
        print("no se pudo comprobar lo devuelto:", e, flush=True)
        return False


def estado():
    r = subprocess.run(["systemctl", "--user", "is-active", UNIDAD], capture_output=True, text=True).stdout.strip()
    print("servicio:", r)
    lineas = open(LOG).read().splitlines() if os.path.exists(LOG) else []
    for l in [x for x in lineas if x.startswith(("benchmark:", "ALERTA"))][-6:] + lineas[-2:]:
        print(" ", l[:200])
    if os.path.exists(FIN):
        print("final:", open(FIN).read())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("modo", choices=("lanzar", "correr", "estado", "parar"))
    ap.add_argument("--horas", type=float, default=4)
    ap.add_argument("--bloque", type=float, default=20)
    ap.add_argument("--vatios", default="10,15,25")
    ap.add_argument("--limites", default="40,60")
    ap.add_argument("--dormir", action="store_true")
    a = ap.parse_args()
    if os.path.exists(os.path.expanduser("~/.qam-nav-stop")):
        raise SystemExit("PARADO: existe ~/.qam-nav-stop")
    {"lanzar": lanzar, "correr": correr}.get(a.modo, lambda _: None)(a) if a.modo in ("lanzar", "correr") else (
        estado() if a.modo == "estado" else subprocess.run(["systemctl", "--user", "stop", UNIDAD]))


if __name__ == "__main__":
    main()
