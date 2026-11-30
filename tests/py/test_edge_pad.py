"""Gestos de borde conectados al táctil (PadRunner._touch_feed). Apagados por defecto. python3 tests/py/test_edge_pad.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_pad as q

EV_SYN, EV_ABS = q.EV_SYN, q.EV_ABS


class FX:
    def __init__(self): self.calls = []
    def wheel(self, v, h): self.calls.append(("wheel", v, h))
    def zoom(self, n): self.calls.append(("zoom", n))
    def flush(self): pass
    def pointer(self): return (0, 0)
    def screen_size(self): return (1920, 1080)


def make(edges):
    logs, evs = [], []
    cfg = {"full": False}
    if edges is not None: cfg["edges"] = edges
    r = q.PadRunner(lambda: set(), None, logs.append, lambda: True, event=lambda ev, **d: evs.append((ev, d)), touch=lambda: cfg)
    r._x, r.is_active = FX(), True
    ts = q.TouchScroll((0, 1920), (0, 1080), (1920, 1080), {"ay": 1, "sy": 1, "ax": 0, "sx": 1})
    return r, ts, logs, evs


def swipe(r, ts, pts, dt=0.016):
    """Un dedo (táctil multitoque) que recorre pts y se suelta."""
    t = 0.0
    r._touch_feed(ts, [(EV_ABS, q.ABS_MT_SLOT, 0), (EV_ABS, q.ABS_MT_TRACKING_ID, 5), (EV_ABS, q.ABS_MT_POSITION_X, pts[0][0]), (EV_ABS, q.ABS_MT_POSITION_Y, pts[0][1]), (EV_SYN, 0, 0)], t)
    for x, y in pts[1:]:
        t += dt
        r._touch_feed(ts, [(EV_ABS, q.ABS_MT_POSITION_X, x), (EV_ABS, q.ABS_MT_POSITION_Y, y), (EV_SYN, 0, 0)], t)
    t += dt
    r._touch_feed(ts, [(EV_ABS, q.ABS_MT_TRACKING_ID, -1), (EV_SYN, 0, 0)], t)


down = [(900, 5 + i * 30) for i in range(14)]          # desde el borde de arriba hacia dentro
mid = [(900, 400 + i * 30) for i in range(14)]         # scroll normal, lejos de los bordes

# apagado (por defecto): ningún evento de borde, y el scroll sale como siempre
r, ts, logs, evs = make(None)
swipe(r, ts, down)
assert not [e for e in evs if e[0] == "edge.action"]
assert any(c[0] == "wheel" for c in r._x.calls)

# encendido: desde el borde de arriba → acción «qam»; la rueda no sale mientras es gesto
r, ts, logs, evs = make({"on": True})
swipe(r, ts, down)
acts = [d for e, d in evs if e == "edge.action"]
assert acts == [{"action": "qam", "edge": "top"}], (acts, logs)
assert not any(c[0] == "wheel" for c in r._x.calls), r._x.calls

# tabla propia: el borde de arriba abre el teclado
r, ts, logs, evs = make({"on": True, "table": {"top": "keyboard"}})
swipe(r, ts, down)
assert [d["action"] for e, d in evs if e == "edge.action"] == ["keyboard"]

# acción «none»: se anota pero no se avisa
r, ts, logs, evs = make({"on": True, "table": {"top": "none"}})
swipe(r, ts, down)
assert not [e for e in evs if e[0] == "edge.action"]

# encendido pero scroll normal en mitad de la pantalla: sigue desplazando y no dispara nada
r, ts, logs, evs = make({"on": True})
swipe(r, ts, mid)
assert not [e for e in evs if e[0] == "edge.action"]
assert any(c[0] == "wheel" for c in r._x.calls)

# dos gestos seguidos funcionan (el reconocedor se rearma)
r, ts, logs, evs = make({"on": True})
swipe(r, ts, down); swipe(r, ts, down)
assert len([e for e in evs if e[0] == "edge.action"]) == 2
print("ok")

# la gota: se crea con el gesto y se pinta; si el dedo no estaba en un borde no se crea
import qam_edgefx
seen = []
class FakeFx:
    def __init__(self, x, log): self.x, self.edge, self.releasing = x, None, False
    def begin(self, edge, along, gid): self.edge = edge; seen.append(("begin", edge, along))
    def update(self, frac, along): seen.append(("update", round(frac, 1)))
    def commit(self): seen.append(("commit",))
    def release(self): seen.append(("release",))
    def tick(self, now): return False
orig = qam_edgefx.EdgeFx
qam_edgefx.EdgeFx = FakeFx
r, ts, logs, evs = make({"on": True})
r._x.cardinals = lambda name: [7]
swipe(r, ts, down)
assert seen[0][:2] == ("begin", "top") and ("commit",) in seen and seen[-1] == ("release",), seen
seen.clear()
r, ts, logs, evs = make({"on": True}); r._x.cardinals = lambda name: [7]
swipe(r, ts, mid)
assert seen == [], seen
qam_edgefx.EdgeFx = orig
print("ok fx")

# dev.128: con `edges` vacío ({}) los gestos están encendidos (los apaga {"on": false}); sin la clave, apagados
r, ts, logs, evs = make({})
swipe(r, ts, down)
assert [d["action"] for e, d in evs if e == "edge.action"] == ["qam"]
r, ts, logs, evs = make({"on": False})
swipe(r, ts, down)
assert not [e for e in evs if e[0] == "edge.action"]
# los lados cambian de app por defecto
r, ts, logs, evs = make({})
swipe(r, ts, [(5 + i * 30, 540) for i in range(14)])
assert [(d["edge"], d["action"]) for e, d in evs if e == "edge.action"] == [("left", "switcher")]
print("ok dev.128")
