"""dev.188 · Si en Modo Juego aparece Steam de escritorio, se vuelve solo al Modo Juego (steam://open/bigpicture; no reinicia nada).

Visto en la Ally el 13-dic: algo que abre y cierra páginas en el navegador interno dejó Steam en su interfaz de escritorio dentro de
gamescope y los juegos quedaban tapados. Se mira por CEF (127.0.0.1:8080) si existe la ventana «Steam Big Picture Mode»."""
import json
import os
import urllib.request

PAGES_URL = "http://127.0.0.1:8080/json/list"
GAME_PAGE = "Steam Big Picture Mode"
EVERY = 3.0
LOST_FOR = 10.0                 # sin la interfaz de juego de seguido antes de actuar
MAX_TIMES, WINDOW = 3, 600.0    # si vuelve a caer una y otra vez, no insistir
OFF_FILE = "modo-off"           # crear este archivo en los ajustes del plugin la apaga


class Guard:
    """La decisión, sin efectos (probada aparte). `step` devuelve True cuando hay que pedir el Modo Juego."""

    def __init__(self):
        self.seen = False       # solo actúa si antes vio la interfaz de juego (así no compite con un Steam que arranca)
        self.lost_since = None
        self.times = []

    def step(self, now: float, state: str) -> bool:
        if state == "game":
            self.seen, self.lost_since = True, None
            return False
        if state != "desktop":  # no se puede saber (Steam cerrándose o abriéndose, o fuera de gamescope): empezar de cero
            self.seen, self.lost_since = False, None
            return False
        if not self.seen:
            return False
        if self.lost_since is None:
            self.lost_since = now
        if now - self.lost_since < LOST_FOR:
            return False
        self.times = [t for t in self.times if now - t < WINDOW]
        if len(self.times) >= MAX_TIMES:
            return False
        self.times.append(now)
        self.lost_since = None
        return True


def gamescope_running(proc: str = "/proc") -> bool:
    try:
        for d in os.listdir(proc):
            if d.isdigit():
                try:
                    with open(os.path.join(proc, d, "comm"), encoding="utf-8", errors="replace") as f:
                        if f.read().strip() == "gamescope-wl":
                            return True
                except OSError:
                    continue
    except OSError:
        pass
    return False


def state(pages=None, session=None) -> str:
    """game · desktop (en gamescope pero sin la interfaz de juego) · unknown."""
    try:
        if not (gamescope_running() if session is None else session):
            return "unknown"
        if pages is None:
            with urllib.request.urlopen(PAGES_URL, timeout=4) as r:
                pages = json.load(r)
        titles = {p.get("title") for p in pages}
        if GAME_PAGE in titles:
            return "game"
        return "desktop" if "SharedJSContext" in titles else "unknown"
    except Exception:  # noqa: BLE001 — ante la duda no se toca nada
        return "unknown"
