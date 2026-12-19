#!/usr/bin/env python3
"""Potencia desde la terminal, a través de Panel de Control (no se modifica el plugin). Necesita Steam en marcha.

  tdp.py              estado actual
  tdp.py 15           deja 15 W (activa su control, escribe y lo suelta: el valor se queda)
  tdp.py 15 --retener deja 15 W con el control de Panel de Control activado
  tdp.py soltar       apaga el control de Panel de Control

Cada cambio se comprueba leyendo el límite real del equipo."""
import argparse, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from matriz import PL1, pdc, potencia  # noqa: E402
from tirones import Pagina, _leer  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("orden", nargs="?", default="estado", help="estado, soltar o los vatios")
    ap.add_argument("--retener", action="store_true")
    a = ap.parse_args()
    if a.orden not in ("estado", "soltar") and not (a.orden.isdigit() and 7 <= int(a.orden) <= 30):
        ap.error("usa estado, soltar o un número de 7 a 30")
    pag = Pagina()
    codigo = 0
    if a.orden.isdigit():
        estaba = pdc(pag, "get_tdp_state")["control"]
        pdc(pag, "set_tdp_control_enabled", True)
        if not potencia(pag, int(a.orden)):
            print("no se aplicó", file=sys.stderr)
            codigo = 1
        if not (a.retener or estaba):
            pdc(pag, "set_tdp_control_enabled", False)
            time.sleep(3)
    elif a.orden == "soltar":
        pdc(pag, "set_tdp_control_enabled", False)
        time.sleep(3)
    e = pdc(pag, "get_tdp_state")
    print(f"límite real: {_leer(PL1).strip()} W · Panel de Control: {e['watts']} W, control {'activado' if e['control'] else 'apagado'}")
    sys.exit(codigo)


if __name__ == "__main__":
    main()
