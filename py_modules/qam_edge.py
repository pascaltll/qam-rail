"""Gestos de borde para la capa X (dev.120): deslizar desde arriba, abajo, izquierda o derecha, como en una tablet. Puro: sin X, sin evdev, sin reloj.

Entrada: eventos de un dedo en píxeles de pantalla (`down`, `move`, `up`) con su hora en segundos y `fingers` (cuántos dedos hay apoyados).
Salida: lista de eventos (tipo, datos). El reconocedor NO decide qué hace cada gesto: eso lo dice `GestureTable` (borde → acción).

Un gesto de borde empieza con el dedo dentro de la franja `zone` de un borde y se mueve hacia dentro. Se confirma al soltar, o antes con `edge.commit`
si ya recorrió `commit` píxeles (para animar mientras arrastra). Se cancela si entra un segundo dedo, si tarda más de `max_time`, si va demasiado
torcido o si no llega a `min_dist`. En una esquina manda el movimiento: el eje dominante decide el borde."""
from __future__ import annotations

from dataclasses import dataclass, field

EDGES = ("top", "bottom", "left", "right")
ACTIONS = ("none", "qam", "keyboard", "switcher", "recents", "back", "home", "notifications")
DEFAULT_TABLE = {"top": "qam", "bottom": "recents", "left": "switcher", "right": "switcher"}   # dev.131: arriba QAM, los lados saltan a la app anterior, abajo el cambiador visual


@dataclass
class EdgeConfig:
    width: int = 1920
    height: int = 1080
    zone: int = 36            # franja del borde donde puede empezar el gesto (px de pantalla)
    min_dist: int = 140       # recorrido hacia dentro para contar como deslizamiento
    commit: int = 90          # recorrido a partir del cual se avisa «commit» mientras se arrastra
    max_time: float = 0.9     # s desde que se apoya el dedo
    max_skew: float = 0.6     # desvío lateral permitido respecto al recorrido (tan del ángulo)
    scroll: int = 24          # movimiento a lo largo del borde, sin entrar, a partir del cual es scroll y no un gesto
    edges: tuple = EDGES      # bordes con gesto; los demás son pantalla normal
    min_speed: float = 120.0  # px/s medios mínimos (descarta arrastres lentos que son otra cosa, p. ej. scroll)


def edge_at(cfg: EdgeConfig, x: float, y: float) -> list:
    """Bordes cuya franja contiene el punto (0, 1 o 2 en una esquina)."""
    out = []
    if y <= cfg.zone: out.append("top")
    if y >= cfg.height - 1 - cfg.zone: out.append("bottom")
    if x <= cfg.zone: out.append("left")
    if x >= cfg.width - 1 - cfg.zone: out.append("right")
    return [e for e in out if e in cfg.edges]


def _inward(edge: str, dx: float, dy: float) -> tuple:
    """(recorrido hacia dentro, desvío lateral) para un borde."""
    if edge == "top": return dy, abs(dx)
    if edge == "bottom": return -dy, abs(dx)
    if edge == "left": return dx, abs(dy)
    return -dx, abs(dy)


class EdgeRecognizer:
    def __init__(self, cfg: EdgeConfig | None = None):
        self.cfg = cfg or EdgeConfig()
        self.reset()

    def reset(self) -> None:
        self.cands: list = []       # bordes posibles (una esquina da dos)
        self.start = (0.0, 0.0)
        self.t0 = 0.0
        self.edge: str | None = None
        self.committed = False
        self.dead = True            # sin gesto en curso

    def _pick(self, dx: float, dy: float) -> str | None:
        best, bd = None, 0.0
        for e in self.cands:
            d, _ = _inward(e, dx, dy)
            if d > bd: best, bd = e, d
        return best

    def feed(self, kind: str, x: float, y: float, t: float, fingers: int = 1) -> list:
        ev: list = []
        if kind == "down":
            self.reset()
            if fingers > 1:
                return ev
            self.cands = edge_at(self.cfg, x, y)
            if self.cands:
                self.start, self.t0, self.dead = (x, y), t, False
                ev.append(("edge.start", {"edges": list(self.cands)}))
            return ev
        if self.dead:
            return ev
        if fingers > 1:
            return self._cancel("two_fingers")
        dx, dy = x - self.start[0], y - self.start[1]
        if t - self.t0 > self.cfg.max_time and kind != "up":
            return self._cancel("timeout")
        if kind == "move":
            if self.edge is None:
                e = self._pick(dx, dy)
                if e is not None and abs(_inward(e, dx, dy)[0]) > 12:   # el eje dominante decide en las esquinas
                    d, s = _inward(e, dx, dy)
                    if s > d * self.cfg.max_skew + 8:
                        return self._cancel("skew")
                    self.edge = e
                elif all(s > self.cfg.scroll and s > d for d, s in (_inward(c, dx, dy) for c in self.cands)):
                    return self._cancel("scroll")   # va a lo largo del borde: es scroll; sin esto quedaba retenido hasta `max_time`
            if self.edge is not None:
                d, s = _inward(self.edge, dx, dy)
                if d < -20:
                    return self._cancel("wrong_way")
                if s > max(d, 1) * self.cfg.max_skew + 24:
                    return self._cancel("skew")
                if not self.committed and d >= self.cfg.commit:
                    self.committed = True
                    ev.append(("edge.commit", {"edge": self.edge, "dist": round(d)}))
                if d > 0:
                    ev.append(("edge.progress", {"edge": self.edge, "dist": round(d), "frac": min(1.0, d / self.cfg.min_dist)}))
            return ev
        if kind == "up":
            e = self.edge or self._pick(dx, dy)
            if e is None:
                return self._cancel("none")
            d, s = _inward(e, dx, dy)
            dt = max(t - self.t0, 1e-3)
            speed = d / dt
            self.dead = True
            if d < self.cfg.min_dist: return [("edge.cancel", {"reason": "short", "edge": e})]
            if t - self.t0 > self.cfg.max_time: return [("edge.cancel", {"reason": "timeout", "edge": e})]
            if s > d * self.cfg.max_skew: return [("edge.cancel", {"reason": "skew", "edge": e})]
            if speed < self.cfg.min_speed: return [("edge.cancel", {"reason": "slow", "edge": e})]
            return [("edge.swipe", {"edge": e, "dist": round(d), "ms": round(dt * 1000), "speed": round(speed)})]
        return ev

    def _cancel(self, why: str) -> list:
        e = self.edge
        self.dead = True
        return [("edge.cancel", {"reason": why, "edge": e})]


class GestureTable:
    """Qué hace cada borde. Valida: bordes y acciones conocidos; no se puede dejar un borde sin acción (usa «none»)."""

    def __init__(self, table: dict | None = None):
        self.table = dict(DEFAULT_TABLE)
        for e, a in (table or {}).items():
            self.set(e, a)

    def set(self, edge: str, action: str) -> None:
        if edge not in EDGES: raise ValueError(f"borde desconocido: {edge}")
        if action not in ACTIONS: raise ValueError(f"acción desconocida: {action}")
        self.table[edge] = action

    def resolve(self, edge: str, blocked: set | None = None) -> str:
        """Acción de un borde; «none» si la app de delante lo reserva (`blocked`: bordes que esa app usa para sí, p. ej. la barra de Firefox arriba)."""
        if blocked and edge in blocked: return "none"
        return self.table.get(edge, "none")
