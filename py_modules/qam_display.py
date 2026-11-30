"""Qué pantalla se está usando, preguntando al sistema (no por el ancho: una TV a 1920x1080 mide lo mismo que la Ally). Puro, salvo `connectors`."""
from pathlib import Path


def connectors(base: str = "/sys/class/drm") -> list:
    """(nombre, conectado, encendido) de cada salida de vídeo. «card1-DP-2» → «DP-2»."""
    out = []
    for d in sorted(Path(base).glob("card*-*")):
        try:
            status = (d / "status").read_text().strip()
            enabled = (d / "enabled").read_text().strip()
        except OSError:
            continue
        out.append((d.name.split("-", 1)[1], status == "connected", enabled == "enabled"))
    return out


def summarize(conns: list) -> dict:
    """external = hay una pantalla de fuera encendida; internal = la del equipo sigue encendida."""
    real = [(n, on) for n, connected, on in conns if connected and not n.startswith("Writeback")]
    own = ("eDP", "LVDS", "DSI")
    return {
        "external": any(on for n, on in real if not n.startswith(own)),
        "internal": any(on for n, on in real if n.startswith(own)),
    }


def parse_vrr_capable(xprop_out: str):
    """`xprop -root GAMESCOPE_VRR_CAPABLE` → True / False, o None si gamescope no lo dice."""
    if "=" not in xprop_out:
        return None
    v = xprop_out.rsplit("=", 1)[1].strip()
    return v == "1" if v in ("0", "1") else None
