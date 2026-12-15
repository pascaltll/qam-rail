#!/usr/bin/env python3
"""Cuánto consume lo que está en marcha (un juego real o el benchmark). Solo lee sensores: no toca nada ni la pantalla.

  consumo.py --minutos 10 --nombre "Metro, combate"      lee cada segundo mientras juegas
  consumo.py --tabla                                     pone juntas todas las lecturas guardadas

Guarda en ~/qam-tirones/consumo-*.json. Para comparar, misma potencia (TDP) y mismo límite de FPS."""
import argparse, glob, json, os, re, statistics, subprocess, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carga import SALIDA, Sensores  # noqa: E402

CAMPOS = (("gpu", "gráfica %"), ("cpu_pct", "CPU %"), ("watts", "W"), ("mhz", "MHz"), ("vram_mb", "VRAM MB"),
          ("gtt_mb", "GTT MB"), ("ram_libre_mb", "RAM libre MB"), ("temp_gpu", "°C"), ("tdp_w", "TDP"),
          ("disco_mb_s", "disco MB/s"), ("red_kb_s", "red KB/s"))


def resumen(lecturas):
    """Puro: por campo, la mediana y la banda habitual (percentiles 10 y 90)."""
    out = {}
    for k, _ in CAMPOS:
        v = sorted(x[k] for x in lecturas if x.get(k) is not None)
        if v:
            out[k] = [round(statistics.median(v)), round(v[int(0.1 * (len(v) - 1))]), round(v[int(0.9 * (len(v) - 1))])]
    return out


def tabla(datos):
    """Puro: una fila por lectura, «mediana (p10–p90)»."""
    filas = ["| lectura | " + " | ".join(t for _, t in CAMPOS) + " |", "|---" * (len(CAMPOS) + 1) + "|"]
    for d in datos:
        celdas = [f"{v[0]} ({v[1]}–{v[2]})" if (v := d["resumen"].get(k)) else "—" for k, _ in CAMPOS]
        filas.append(f"| {d['nombre']} | " + " | ".join(celdas) + " |")
    return "\n".join(filas)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--minutos", type=float, default=10)
    ap.add_argument("--nombre", default="")
    ap.add_argument("--tabla", action="store_true")
    a = ap.parse_args()
    if a.tabla:
        print(tabla([json.load(open(f)) for f in sorted(glob.glob(f"{SALIDA}/consumo-*.json"))]))
        return
    procesos = subprocess.run(["pgrep", "-af", "reaper SteamLaunch"], capture_output=True, text=True).stdout
    juego = m.group(1) if (m := re.search(r"AppId=(\d+)", procesos)) else None
    if not juego:
        raise SystemExit("no hay ningún juego en marcha")
    sensores, lecturas = Sensores(), []
    ruta = f"{SALIDA}/consumo-{time.strftime('%Y%m%d-%H%M%S')}.json"
    os.makedirs(SALIDA, exist_ok=True)
    fin = time.monotonic() + a.minutos * 60
    print(f"leyendo {a.minutos:g} min (juego {juego}); Ctrl+C para antes", flush=True)
    try:
        while time.monotonic() < fin:
            lecturas.append(sensores.leer())
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    d = {"nombre": a.nombre or f"juego {juego}", "juego": juego, "segundos": len(lecturas), "resumen": resumen(lecturas)}
    with open(ruta, "w") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    print(tabla([d]))
    print("registro:", ruta)


if __name__ == "__main__":
    main()
