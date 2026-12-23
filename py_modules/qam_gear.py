"""Abrir apps desde Gear Lever en Game Mode. Gear Lever abre un AppImage con `flatpak-spawn --host gtk-launch X.desktop`, y eso corre en el entorno de
`flatpak-session-helper`, que en Game Mode no tiene DISPLAY («cannot open display»). Además, aunque se abriera, gamescope no enseña una ventana sin STEAM_GAME.
Si el AppImage no está integrado, Gear Lever ejecuta su ruta tal cual, con el mismo problema.
Aquí: un `flatpak-spawn` propio, solo para la copia de Gear Lever que abre QAM Rail, que deja el pedido en un archivo; el plugin lo recoge y abre la app
por el camino de siempre (`desktop_run`: DISPLAY, etiqueta y capa base). Si nadie recoge el pedido en 2 s, la abre él mismo con DISPLAY."""
import os
import re

KEY = "it.mijorus.gearlever"
ASK = "pedido"

SHIM = """#!/bin/sh
# Lo escribe QAM Rail (py_modules/qam_gear.py). Solo lo ve la copia de Gear Lever abierta desde el panel.
real="${QAM_GEAR_REAL:-/usr/bin/flatpak-spawn}"
dir="$(dirname "$0")"
[ "$1" = --host ] || exec "$real" "$@"
shift
abrir=
case "$1" in
  gtk-launch) [ $# -eq 2 ] && abrir=1 ;;
  /*) abrir=1 ;;
esac
if [ -n "$abrir" ]; then
  printf '%s\\n' "$@" > "$dir/pedido.tmp" && mv -f "$dir/pedido.tmp" "$dir/pedido"
  n=0
  while [ $n -lt 20 ]; do
    [ -e "$dir/pedido" ] || exit 0
    sleep 0.1
    n=$((n + 1))
  done
  mv "$dir/pedido" "$dir/pedido.tmp" 2>/dev/null || exit 0
fi
exec "$real" --host --env=DISPLAY="${QAM_GEAR_DISPLAY:-:0}" "$@"
"""


def install(folder: str) -> str:
    """Escribe el `flatpak-spawn` propio en `folder` y limpia un pedido viejo. Devuelve la carpeta."""
    os.makedirs(folder, exist_ok=True)
    p = os.path.join(folder, "flatpak-spawn")
    with open(p, "w", encoding="utf-8") as fh:
        fh.write(SHIM)
    os.chmod(p, 0o755)
    drop(folder)
    return folder


def wrap(argv: list, folder: str, display: str) -> list:
    """La orden de Gear Lever con nuestro `flatpak-spawn` por delante en su PATH. Si no es un `flatpak run`, tal cual."""
    if len(argv) < 3 or os.path.basename(argv[0]) != "flatpak" or argv[1] != "run":
        return list(argv)
    return [*argv[:2], f"--env=PATH={folder}:/app/bin:/usr/bin", f"--env=QAM_GEAR_DISPLAY={display}", *argv[2:]]


def asked(folder: str) -> list | None:
    """Lo que pide abrir Gear Lever, o None: ["gtk-launch", "X.desktop"] (integrado) o ["/ruta/x.AppImage", opciones…] (sin integrar)."""
    try:
        with open(os.path.join(folder, ASK), encoding="utf-8") as fh:
            args = fh.read(8000).rstrip("\n").split("\n")
    except (OSError, UnicodeDecodeError):
        return None
    if args[0] == "gtk-launch" and len(args) == 2:
        name = args[1] if args[1].endswith(".desktop") else args[1] + ".desktop"
        # Solo un nombre de archivo: nada de rutas.
        return ["gtk-launch", name] if re.fullmatch(r"[^/\0\n]{1,200}\.desktop", name) and not name.startswith(".") else None
    return args if os.path.isabs(args[0]) and len(args) <= 40 else None


def drop(folder: str) -> None:
    """Pedido recogido (al desaparecer, el `flatpak-spawn` propio sabe que no tiene que abrir nada)."""
    try:
        os.remove(os.path.join(folder, ASK))
    except OSError:
        pass
