"""Estado de las apps de la capa X y plan de transiciones (dev.120). Puro: sin X ni sistema; lo usará el gestor cuando se conecte.

Estados de una app: closed → starting → visible ⇄ background; visible/background → minimized; cualquiera abierta → hung → (closed | visible).
Una app «visible» es la que gamescope muestra (su gid va primero en la capa base). `MRU` es la lista de apps por uso reciente: el cambiador de apps
y «volver a la anterior» salen de ahí."""
from __future__ import annotations

STATES = ("closed", "starting", "visible", "background", "minimized", "hung")
EVENTS = ("launch", "window", "show", "hide", "minimize", "close", "hang", "recover")

_T = {
    ("closed", "launch"): "starting",
    ("starting", "window"): "visible",
    ("starting", "close"): "closed",
    ("starting", "hang"): "hung",
    ("visible", "hide"): "background",
    ("visible", "minimize"): "minimized",
    ("visible", "close"): "closed",
    ("visible", "hang"): "hung",
    ("background", "show"): "visible",
    ("background", "minimize"): "minimized",
    ("background", "close"): "closed",
    ("background", "hang"): "hung",
    ("minimized", "show"): "visible",
    ("minimized", "close"): "closed",
    ("hung", "recover"): "visible",
    ("hung", "close"): "closed",
}


def step(state: str, event: str) -> str:
    """Estado siguiente. Un evento que no aplica deja el estado igual (nunca lanza: las órdenes llegan desordenadas y repetidas)."""
    if state not in STATES or event not in EVENTS:
        raise ValueError(f"{state}/{event}")
    return _T.get((state, event), state)


def mru_touch(mru: list, key: str) -> list:
    """La app usada pasa al frente; sin duplicados."""
    return [key] + [k for k in mru if k != key]


def mru_drop(mru: list, key: str) -> list:
    return [k for k in mru if k != key]


def previous_app(mru: list, current: str | None) -> str | None:
    """La app anterior a la actual (para «volver» y para el cambio rápido); None si no hay otra."""
    for k in mru:
        if k != current:
            return k
    return None


def cycle(mru: list, current: str | None, step_: int = 1) -> str | None:
    """Siguiente app del cambiador (en orden de uso reciente, circular); step_=-1 va hacia atrás."""
    if not mru: return None
    if current not in mru: return mru[0]
    return mru[(mru.index(current) + step_) % len(mru)]


# --- transiciones ---------------------------------------------------------------------------------------------------------------------------
# Lo que se puede hacer SIN tocar la app (medido el 25-nov): cambiar capa base/overlay y dibujar con la interfaz de Steam por encima. No se redimensiona
# la ventana (Firefox/Edge recomponen la página) y la opacidad de X no se aplica a la ventana base de gamescope.
BUDGET_MS = {"cut": 150, "cover": 350}   # presupuesto por tipo; las pruebas en la Ally fallan si se supera


def plan_transition(src: str | None, dst: str | None, cover_ok: bool = True) -> dict:
    """Cómo pasar de `src` a `dst` (claves de app, None = Steam). `cover`: la interfaz de Steam tapa el cambio con un velo/deslizamiento y mientras tanto se
    cambia la capa base (el usuario no ve el salto); `cut`: corte limpio. Mismo origen y destino = nada."""
    if src == dst:
        return {"kind": "none", "steps": [], "budget_ms": 0}
    if dst is None:
        kind, steps = "cut", ["overlay_off", "base_without_src"]
    elif src is None:
        kind, steps = "cut", ["base_with_dst", "overlay_off"]
    elif cover_ok:
        kind, steps = "cover", ["overlay_on", "veil_in", "base_swap", "veil_out", "overlay_off"]
    else:
        kind, steps = "cut", ["base_swap"]
    return {"kind": kind, "steps": steps, "budget_ms": BUDGET_MS.get(kind, 150)}
