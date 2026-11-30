"""Gestos de borde y estado de apps (puros). python3 tests/py/test_edge.py"""
import os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_edge as e
import qam_appstate as a

def run(rec, pts, dt=0.016, fingers=1):
    """pts: [(x,y)...]; el primero es down, el último up."""
    out, t = [], 0.0
    for i, (x, y) in enumerate(pts):
        k = "down" if i == 0 else "up" if i == len(pts) - 1 else "move"
        out += rec.feed(k, x, y, t, fingers); t += dt
    return out

def line(x0, y0, x1, y1, n=12):
    return [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n + 1)]

kinds = lambda ev: [k for k, _ in ev]
last = lambda ev: ev[-1]

# --- los cuatro bordes se reconocen
for name, pts in {"top": line(900, 5, 900, 400), "bottom": line(900, 1075, 900, 680), "left": line(5, 500, 400, 500), "right": line(1915, 500, 1520, 500)}.items():
    ev = run(e.EdgeRecognizer(), pts)
    assert last(ev)[0] == "edge.swipe" and last(ev)[1]["edge"] == name, (name, ev[-2:])
    assert "edge.start" in kinds(ev) and "edge.commit" in kinds(ev)

# --- no es gesto de borde
assert kinds(run(e.EdgeRecognizer(), line(900, 400, 900, 800))) == []                       # no empieza en el borde
assert last(run(e.EdgeRecognizer(), line(900, 5, 900, 80)))[1]["reason"] == "short"        # recorrido corto
assert last(run(e.EdgeRecognizer(), line(900, 5, 900, 400), dt=0.2))[1]["reason"] in ("timeout", "slow")   # demasiado lento
ev = run(e.EdgeRecognizer(), line(900, 5, 900, 400)[:5] + [(900 + 300, 300), (1300, 400)])   # se tuerce
assert last(ev)[0] == "edge.cancel" and last(ev)[1]["reason"] == "skew", ev[-1]
assert last(run(e.EdgeRecognizer(), line(900, 5, 900, -60)))[0] == "edge.cancel"             # hacia fuera
# un segundo dedo cancela
r = e.EdgeRecognizer(); r.feed("down", 900, 5, 0); r.feed("move", 900, 60, 0.05)
assert r.feed("move", 900, 120, 0.08, fingers=2)[0][1]["reason"] == "two_fingers"
assert r.feed("up", 900, 300, 0.2) == []                                                    # y no confirma después
assert e.EdgeRecognizer().feed("down", 900, 5, 0, fingers=2) == []                           # dos dedos desde el principio: nada
# scroll normal en el centro nunca dispara
assert not any(k.startswith("edge.") for k in kinds(run(e.EdgeRecognizer(), line(900, 300, 900, 900))))

# --- esquinas: manda el eje dominante
ev = run(e.EdgeRecognizer(), line(6, 6, 6, 400))
assert last(ev)[1]["edge"] == "top", last(ev)
ev = run(e.EdgeRecognizer(), line(6, 6, 400, 6))
assert last(ev)[1]["edge"] == "left", last(ev)
assert e.edge_at(e.EdgeConfig(), 6, 6) == ["top", "left"] and e.edge_at(e.EdgeConfig(), 960, 540) == []

# --- progreso para animar mientras arrastra
ev = run(e.EdgeRecognizer(), line(900, 5, 900, 400))
fr = [d["frac"] for k, d in ev if k == "edge.progress"]
assert fr == sorted(fr) and fr[-1] == 1.0 and 0 < fr[0] < 1

# --- reutilizable: un gesto tras otro
r = e.EdgeRecognizer()
assert last(run(r, line(900, 5, 900, 400)))[0] == "edge.swipe"
assert last(run(r, line(5, 500, 400, 500)))[1]["edge"] == "left"

# --- tabla de acciones
t = e.GestureTable()
assert t.resolve("top") == "qam" and t.resolve("right") == "switcher" and t.resolve("bottom") == "recents"
t.set("right", "keyboard"); assert t.resolve("right") == "keyboard"
assert t.resolve("top", blocked={"top"}) == "none"                                          # la app reserva su borde
for bad in (("arriba", "qam"), ("top", "volar")):
    try: t.set(*bad); raise SystemExit("debía fallar")
    except ValueError: pass
assert e.GestureTable({"left": "home"}).resolve("left") == "home"

# --- máquina de estados: todo camino válido y los inválidos no hacen nada
assert a.step("closed", "launch") == "starting" and a.step("starting", "window") == "visible"
assert a.step("visible", "hide") == "background" and a.step("background", "show") == "visible"
assert a.step("visible", "minimize") == "minimized" and a.step("minimized", "show") == "visible"
assert a.step("visible", "hang") == "hung" and a.step("hung", "recover") == "visible" and a.step("hung", "close") == "closed"
assert a.step("closed", "show") == "closed" and a.step("visible", "launch") == "visible"    # órdenes repetidas o desordenadas: sin efecto
for s in a.STATES:
    for ev_ in a.EVENTS:
        assert a.step(s, ev_) in a.STATES
for s in a.STATES:
    if s != "closed": assert a.step(s, "close") in ("closed", s)
try: a.step("volando", "launch"); raise SystemExit("debía fallar")
except ValueError: pass

# --- MRU y cambiador
m = []
for k in ("A", "B", "C", "B"): m = a.mru_touch(m, k)
assert m == ["B", "C", "A"], m
assert a.previous_app(m, "B") == "C" and a.previous_app(["A"], "A") is None and a.previous_app([], None) is None
assert a.cycle(m, "B") == "C" and a.cycle(m, "A") == "B" and a.cycle(m, "B", -1) == "A" and a.cycle(m, None) == "B" and a.cycle([], "B") is None
assert a.mru_drop(m, "C") == ["B", "A"]

# --- plan de transición
assert a.plan_transition("A", "A")["kind"] == "none"
assert a.plan_transition("A", None)["kind"] == "cut" and a.plan_transition(None, "A")["kind"] == "cut"
p = a.plan_transition("A", "B"); assert p["kind"] == "cover" and "base_swap" in p["steps"] and p["steps"][0] == "overlay_on" and p["steps"][-1] == "overlay_off"
assert a.plan_transition("A", "B", cover_ok=False)["kind"] == "cut"
assert all(a.plan_transition(x, y)["budget_ms"] > 0 for x, y in (("A", None), (None, "A"), ("A", "B")))

# --- rendimiento: reconocer 1000 gestos completos debe costar muy poco (corre dentro del bucle de 60 Hz del mando)
r = e.EdgeRecognizer(); pts = line(900, 5, 900, 400, 24); t0 = time.perf_counter()
for _ in range(1000): run(r, pts)
ms = (time.perf_counter() - t0) * 1000 / 1000
assert ms < 1.0, f"{ms:.3f} ms por gesto"
print(f"ok test_edge ({ms:.3f} ms por gesto de 25 puntos)")
