"""dev.180 · Doble pulsación del botón QAM leída del mando (evdev), con vibración.

Medido en la Ally (3-dic): InputPlumber manda el botón QAM al mando virtual («X-Box One Elite 2 pad») como la combinación
Guía (BTN_MODE 316) + A (BTN_SOUTH 304). En una doble pulsación rápida (~300 ms entre pulsos) la segunda sale a menudo solo como
«A», 50–80 ms después de soltar Guía. Steam además retrasa el QAM para ver si es una combinación: desde MenuStore los dos pulsos se
veían a 0,9–1,2 s y casi nunca entraba. Aquí se ven con los tiempos reales.

Un pulso QAM = BTN_MODE pulsado y A pulsada mientras tanto. Doble = otro pulso QAM, o una A suelta poco después de soltar el
primero, dentro de la ventana.
"""
import fcntl
import os
import re
import struct

BTN_SOUTH, BTN_MODE = 304, 316
EV_KEY, EV_FF, FF_RUMBLE = 0x01, 0x15, 0x50
EVIOCSFF, EVIOCRMFF = 0x40304580, 0x40044581
EVENT_FMT = "llHHi"
EVENT_SIZE = struct.calcsize(EVENT_FMT)


class Detector:
    """Puro (probado). feed(code, val, t) → "press" en el primer pulso QAM, "double" cuando se completa una doble pulsación, si no None."""

    def __init__(self, window: float = 0.6, lone_a: float = 0.35):
        self.window = window          # s entre el inicio del primer pulso y el segundo
        self.lone_a = lone_a          # s tras soltar Guía en los que una A suelta cuenta como segundo pulso
        self.mode_down = None         # t en que se pulsó Guía (None: suelta)
        self.chord = False            # la Guía actual lleva A: es un pulso QAM
        self.last_press = None        # t de inicio del último pulso QAM
        self.last_release = None      # t en que se soltó la Guía de ese pulso

    def _press(self, t: float):
        if self.last_press is not None and t - self.last_press <= self.window:
            self.last_press = self.last_release = None
            return "double"
        self.last_press, self.last_release = t, None
        return "press"

    def feed(self, code: int, val: int, t: float):
        if code == BTN_MODE:
            if val == 1:
                self.mode_down, self.chord = t, False
                if self.last_press is not None and t - self.last_press <= self.window:
                    self.chord = True                     # dev.183: el 2.º pulso se confirma al llegar la Guía (~80 ms antes que su A)
                    self.last_press = self.last_release = None
                    return "double"
            elif val == 0 and self.mode_down is not None:
                if self.chord:
                    self.last_release = t
                self.mode_down, self.chord = None, False
            return None
        if code == BTN_SOUTH and val == 1:
            if self.mode_down is not None:
                if self.chord:
                    return None
                self.chord = True
                return self._press(self.mode_down)
            if self.last_release is not None and t - self.last_release <= self.lone_a and t - self.last_press <= self.window:
                return self._press(t)                     # la segunda pulsación llegó solo como «A»
        return None


def find_pads(devices_text: str) -> list:
    """Puro (probado): rutas /dev/input/eventN de los mandos virtuales que pueden traer el QAM (con BTN_MODE)."""
    out = []
    for blk in devices_text.split("\n\n"):
        name = re.search(r'^N: Name="(.*)"', blk, re.M)
        ev = re.search(r"^H: Handlers=.*\b(event\d+)\b", blk, re.M)
        keys = re.search(r"^B: KEY=(.*)$", blk, re.M)
        if not (name and ev and keys) or "pad" not in name.group(1).lower():
            continue
        words = keys.group(1).split()
        bits = 0
        for i, w in enumerate(reversed(words)):
            bits |= int(w, 16) << (64 * i)
        if bits >> BTN_MODE & 1 and bits >> BTN_SOUTH & 1:
            out.append(f"/dev/input/{ev.group(1)}")
    return out


def rumble_start(path: str, ms: int = 120, strong: int = 0xA000, weak: int = 0x7000):
    """Empieza una vibración corta (FF_RUMBLE) y devuelve el descriptor, o None. Hay que cerrarlo cuando acabe: al cerrarlo,
    el núcleo borra el efecto y la vibración se corta. Probado en la Ally con el mando virtual de InputPlumber."""
    try:
        fd = os.open(path, os.O_RDWR | os.O_NONBLOCK)
    except OSError:
        return None
    try:
        eff = bytearray(struct.pack("HhHHHHH", FF_RUMBLE, -1, 0, 0, 0, ms, 0).ljust(16, b"\0") + struct.pack("HH", strong, weak).ljust(32, b"\0"))
        fcntl.ioctl(fd, EVIOCSFF, eff, True)
        eid = struct.unpack_from("h", eff, 2)[0]
        os.write(fd, struct.pack(EVENT_FMT, 0, 0, EV_FF, eid, 1))
        return fd
    except OSError:
        os.close(fd)
        return None


def decode(data: bytes):
    """Eventos de tecla de un bloque leído: [(code, val, t)]."""
    out = []
    for i in range(0, len(data) - EVENT_SIZE + 1, EVENT_SIZE):
        s, us, typ, code, val = struct.unpack_from(EVENT_FMT, data, i)
        if typ == EV_KEY and code in (BTN_MODE, BTN_SOUTH):
            out.append((code, val, s + us / 1e6))
    return out
