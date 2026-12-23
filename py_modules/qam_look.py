"""Aspecto de las apps de escritorio que abre QAM Rail: oscuro cuando el panel está oscuro y zoom del modo tableta. Solo cambia la orden de
lanzamiento (variables y opciones de ESA app): no toca la configuración del escritorio ni del sistema.

Qué obedece cada familia (probado el 23-12-2026 en un Xvfb aislado, GTK 4.24, libadwaita 1.10, Qt 6.12, KF 6.33, Chromium 156):
  Chromium/Electron  --force-dark-mode · --force-device-scale-factor
  GTK 3              GTK_THEME=Adwaita:dark · GDK_SCALE × GDK_DPI_SCALE
  GTK 4              GTK_THEME=Adwaita:dark · solo GDK_SCALE (entero): GDK_DPI_SCALE no hace nada
  libadwaita         solo ADW_DEBUG_COLOR_SCHEME; con GTK_THEME además pierde su estilo
  Qt / KDE           QT_QPA_PLATFORMTHEME=gtk3 (sigue a GTK_THEME) · QT_SCALE_FACTOR
  KDE Connect        (Kirigami) solo lee kdeglobals: se le enseña una copia con los colores de Breeze oscuro"""
import os
import re
import struct
import subprocess

ZOOMS = (1.0, 1.25, 1.5, 1.75, 2.0)
DEFAULT = {"follow": True, "qam_dark": False, "zoom": 1.5, "tablet": False}
KDECONNECT_RE = re.compile(r"^org\.kde\.kdeconnect", re.I)
BREEZE_DARK = "/usr/share/color-schemes/BreezeDark.colors"
PAK = "chrome_100_percent.pak"   # lo llevan todas las apps Electron


def clean(raw) -> dict:
    raw = raw if isinstance(raw, dict) else {}
    try:
        z = float(raw.get("zoom", DEFAULT["zoom"]))
    except (TypeError, ValueError):
        z = DEFAULT["zoom"]
    z = min(ZOOMS, key=lambda a: abs(a - z)) if z == z else DEFAULT["zoom"]
    return {"follow": bool(raw.get("follow", True)), "qam_dark": bool(raw.get("qam_dark", False)), "zoom": z, "tablet": bool(raw.get("tablet", False))}


def is_dark(look: dict) -> bool:
    return bool(look["follow"] and look["qam_dark"])


def zoom_of(look: dict) -> float:
    """El zoom es del modo tableta: sin él las apps salen como siempre."""
    return look["zoom"] if look["tablet"] else 1.0


# ---------------- ¿es Electron? ----------------
_seen: dict = {}


def _appimage_has_pak(path: str) -> bool:
    """Mira el índice del AppImage (squashfs detrás de un ELF) sin montarlo ni ejecutarlo."""
    try:
        st = os.stat(path)
        k = (path, st.st_mtime_ns, st.st_size)
        if k not in _seen:
            with open(path, "rb") as fh:
                h = fh.read(64)
            off = struct.unpack_from("<Q", h, 40)[0] + struct.unpack_from("<H", h, 58)[0] * struct.unpack_from("<H", h, 60)[0]
            out = subprocess.run(["unsquashfs", "-o", str(off), "-l", path], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=8).stdout
            _seen[k] = PAK.encode() in out
        return _seen[k]
    except (OSError, struct.error, subprocess.SubprocessError):
        return False


def _tree_has_pak(root: str, depth: int = 4) -> bool:
    base = root.rstrip("/").count("/")
    for d, dirs, files in os.walk(root):
        if PAK in files:
            return True
        if d.count("/") - base >= depth:
            dirs[:] = []
    return False


def is_electron(argv: list, source: str, key: str, home: str, appimage: str | None = None) -> bool:
    if source == "appimage":
        return "--no-sandbox" in argv or bool(appimage and _appimage_has_pak(appimage))
    if source == "flatpak" and re.fullmatch(r"[A-Za-z0-9_.-]{3,120}", str(key)):
        for base in ("/var/lib/flatpak", os.path.join(home, ".local/share/flatpak")):
            root = os.path.realpath(f"{base}/app/{key}/current/active/files")
            if os.path.isdir(root):
                if root not in _seen:
                    _seen[root] = _tree_has_pak(root)
                return _seen[root]
    return False


def flatpak_runtime(key: str, home: str) -> str:
    for base in ("/var/lib/flatpak", os.path.join(home, ".local/share/flatpak")):
        try:
            with open(f"{base}/app/{key}/current/active/metadata", encoding="utf-8") as fh:
                m = re.search(r"^runtime=(\S+)", fh.read(20000), re.M)
            return m.group(1) if m else ""
        except OSError:
            continue
    return ""


# ---------------- qué se añade ----------------
def env_for(look: dict, source: str, runtime: str = "", firefox: bool = False) -> dict:
    """Variables para una app que no es Chromium ni Electron. Vacío si no hay nada que cambiar."""
    env: dict = {}
    if is_dark(look):
        env["ADW_DEBUG_COLOR_SCHEME"] = "prefer-dark"
        if not runtime.startswith("org.gnome."):   # las apps de GNOME son casi todas libadwaita: con GTK_THEME se ven rotas
            env["GTK_THEME"] = "Adwaita:dark"
        if source == "system":   # dentro de un Flatpak o un AppImage ese complemento de Qt puede no estar
            env["QT_QPA_PLATFORMTHEME"] = "gtk3"
    z = zoom_of(look)
    if z != 1.0:
        if firefox:
            env["GDK_DPI_SCALE"] = f"{z:g}"
        else:
            env["QT_SCALE_FACTOR"] = f"{z:g}"
            if z >= 1.5:   # GTK solo amplía de uno en uno: ×2 con la letra reducida para que el texto quede en `z` (en GTK 4 queda en ×2)
                env["GDK_SCALE"], env["GDK_DPI_SCALE"] = "2", f"{z / 2:g}"
            else:
                env["GDK_DPI_SCALE"] = f"{z:g}"
    return env


def apply(argv: list, look: dict, source: str, chromium: bool, runtime: str = "", firefox: bool = False, own_scale: bool = False) -> tuple:
    """(orden, variables) con el aspecto puesto. Chromium y Electron solo llevan opciones: así los juegos que abre Hydra no heredan nada.
    `own_scale`: el usuario ya eligió un zoom para esta app y manda el suyo."""
    argv = list(argv)
    if own_scale:
        look = {**look, "zoom": 1.0}
    if chromium:
        if is_dark(look) and "--force-dark-mode" not in argv:
            argv.append("--force-dark-mode")
        if zoom_of(look) != 1.0 and not any(a.startswith("--force-device-scale-factor") for a in argv):
            argv.append(f"--force-device-scale-factor={zoom_of(look):g}")
        return argv, {}
    env = env_for(look, source, runtime, firefox)
    if len(argv) > 2 and os.path.basename(argv[0]) == "flatpak" and argv[1] == "run":   # a un Flatpak no le llegan las variables de fuera
        return [*argv[:2], *[f"--env={k}={v}" for k, v in env.items()], *argv[2:]], {}
    return argv, env


def dark_kdeglobals(user: str, breeze: str) -> str:
    """El kdeglobals del usuario con los colores de Breeze oscuro. Lo demás (letra, iconos…) no cambia."""
    colors = re.compile(r"\[(Colors:|ColorEffects:|WM\])")
    parts = lambda t: re.split(r"(?m)^(?=\[)", t or "")   # noqa: E731
    keep = [re.sub(r"(?m)^ColorScheme=.*$", "ColorScheme=BreezeDark", s) for s in parts(user) if not colors.match(s)]
    return "".join(s if s.endswith("\n") or not s else s + "\n" for s in keep + [s for s in parts(breeze) if colors.match(s)])


def wrap_kdeglobals(argv: list, copy: str, home: str, bwrap: str) -> list:
    """La app ve `copy` en lugar de ~/.config/kdeglobals; el archivo de verdad no se toca."""
    return [bwrap, "--dev-bind", "/", "/", "--ro-bind", copy, os.path.join(home, ".config/kdeglobals"), "--", *argv]
