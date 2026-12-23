"""Tacto firme en la capa X: velocidad al soltar, eje fijado, zona muerta sin salto y bordes que no se comen el scroll.
Mismo camino que el dedo real (PadRunner._touch_feed). python3 tests/py/test_touch_firme.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_pad as q

A, S = q.EV_ABS, q.EV_SYN


class FX:
    def __init__(self): self.v = []; self.h = []; self.other = []
    def wheel(self, v, h): self.v.append(v); self.h.append(h)
    def zoom(self, n): self.other.append(("zoom", n))
    def move_abs(self, x, y): self.other.append(("move", x, y))
    def button(self, n, d): self.other.append(("btn", n, d))
    def flush(self): pass
    def pointer(self): return (0, 0)
    def screen_size(self): return (1920, 1080)
    def cardinals(self, name, wid=None): return [7]


class Hi:
    """Rueda fina falsa: guarda lo que se manda (1 unidad = 1 px de dedo con gain 1)."""
    def __init__(self): self.v = []; self.h = []
    def scroll(self, v, h): self.v.append(v); self.h.append(h)


def make(edges=None):
    evs = []
    cfg = {"full": True, "edges": edges if edges is not None else {"on": False}}
    r = q.PadRunner(lambda: set(), None, lambda *_: None, lambda: True, event=lambda ev, **d: evs.append((ev, d)), touch=lambda: cfg)
    r._x, r._hi, r.is_active, r.gain_fn = FX(), Hi(), True, lambda x: 1.0
    q.qam_edgefx = None   # la gota no pinta en las pruebas
    ts = q.TouchScroll((0, 1920), (0, 1080), (1920, 1080), {"ay": 1, "sy": 1, "ax": 0, "sx": 1})
    ts.full = True
    r._ts["ev"] = ts
    return r, ts, evs


def frame(x, y): return [(A, q.ABS_MT_POSITION_X, x), (A, q.ABS_MT_POSITION_Y, y), (S, 0, 0)]
def down(r, ts, x, y, t): r._touch_feed(ts, [(A, q.ABS_MT_SLOT, 0), (A, q.ABS_MT_TRACKING_ID, 5)] + frame(x, y), t)
def move(r, ts, x, y, t): r._touch_feed(ts, frame(x, y), t)
def up(r, ts, t): r._touch_feed(ts, [(A, q.ABS_MT_TRACKING_ID, -1), (S, 0, 0)], t)


def test_parar_y_soltar_no_lanza():
    """Arrastrar, dejar el dedo quieto (el núcleo no manda nada) y soltar: la página se queda donde está."""
    r, ts, _ = make(); down(r, ts, 900, 800, 0)
    for i in range(1, 11): move(r, ts, 900, 800 - 20 * i, i / 60)
    up(r, ts, 10 / 60 + 0.3)
    assert ts.fling == (0.0, 0.0), ts.fling


def test_lote_atrasado_no_dispara_la_velocidad():
    """Tres fotogramas leídos de golpe (el bucle se retrasó) traen su hora: la velocidad es la del dedo, no 16 veces más."""
    r, ts, _ = make(); down(r, ts, 900, 800, 0)
    for i in range(1, 8): move(r, ts, 900, 800 - 10 * i, i / 60)
    lote, horas = [], []
    for i in (8, 9, 10):
        f = frame(900, 800 - 10 * i); lote += f; horas += [i / 60] * len(f)
    r._touch_feed(ts, lote, 10 / 60, horas)
    up(r, ts, 10.5 / 60)
    assert 450 <= abs(ts.fling[1]) <= 750, ts.fling   # el dedo iba a 600 px/s


def test_sin_horas_la_velocidad_queda_acotada():
    r, ts, _ = make(); down(r, ts, 900, 1000, 0)
    r._touch_feed(ts, frame(900, 700) + frame(900, 400) + frame(900, 100), 0.05)
    up(r, ts, 0.051)
    assert abs(ts.fling[1]) <= ts.FLING_MAX, ts.fling


def test_eje_fijado():
    """Un arrastre vertical con el temblor normal del dedo no mueve la página de lado; uno en diagonal mueve los dos ejes."""
    r, ts, _ = make(); down(r, ts, 900, 900, 0)
    for i in range(1, 25): move(r, ts, 900 + (i % 3) * 5 + i, 900 - 20 * i, i / 60)
    assert sum(r._hi.h) == 0 and sum(r._hi.v) > 400, (sum(r._hi.h), sum(r._hi.v))
    up(r, ts, 25 / 60)
    assert ts.fling[0] == 0.0 and ts.fling[1] != 0.0, ts.fling
    r, ts, _ = make(); down(r, ts, 900, 900, 0)
    for i in range(1, 25): move(r, ts, 900 - 18 * i, 900 - 20 * i, i / 60)
    assert sum(r._hi.h) > 300 and sum(r._hi.v) > 300


def test_arranque_sin_salto():
    """Al pasar la zona muerta la página arranca suave: ningún envío mayor que lo que se movió el dedo en ese fotograma."""
    r, ts, _ = make(); down(r, ts, 900, 900, 0)
    for i in range(1, 60): move(r, ts, 900, 900 - 4 * i, i / 120)
    assert max(r._hi.v) <= 5, r._hi.v[:5]


def test_dedo_que_rueda_sigue_siendo_un_toque():
    """14 px (1,1 mm en la Ally) es el dedo al apoyarse, no un arrastre: tiene que hacer clic."""
    r, ts, _ = make(); down(r, ts, 900, 500, 0)
    for i in range(1, 8): move(r, ts, 900, 500 + 2 * i, i / 60)
    up(r, ts, 0.13); r._pend_run(99, force=True)
    assert ("btn", 1, True) in r._x.other and not r._hi.v


def test_scroll_pegado_al_borde_lateral():
    """Con el pulgar en la franja izquierda, un arrastre vertical desplaza enseguida y no pierde recorrido (antes esperaba 0,9 s)."""
    r, ts, evs = make({"on": True}); down(r, ts, 10, 900, 0)
    for i in range(1, 21): move(r, ts, 10, 900 - 15 * i, i / 60)
    assert sum(r._hi.v) >= 300 - ts.DEAD_PX - 2, sum(r._hi.v)
    up(r, ts, 21 / 60)
    assert not [e for e in evs if e[0] == "edge.action"]


def test_borde_sin_accion_no_retiene():
    """Un borde puesto en «nada» es pantalla normal: el arrastre desde ahí desplaza."""
    r, ts, evs = make({"on": True, "table": {"bottom": "none"}}); down(r, ts, 900, 1075, 0)
    for i in range(1, 21): move(r, ts, 900, 1075 - 15 * i, i / 60)
    assert sum(r._hi.v) > 250, sum(r._hi.v)


def test_gesto_de_borde_no_deja_inercia():
    """Medido en la Ally (23-12, 09:29:05): tras «ver apps» la app de debajo seguía recibiendo 79 clics de rueda."""
    r, ts, evs = make({"on": True}); down(r, ts, 900, 1075, 0)
    for i in range(1, 13): move(r, ts, 900, 1075 - 40 * i, i / 60)
    up(r, ts, 13 / 60)
    assert [d["action"] for e, d in evs if e == "edge.action"] == ["recents"]
    assert ts.fling == (0.0, 0.0) and not r._hi.v, (ts.fling, r._hi.v)


def test_lanzar_seguido_acelera():
    """Lanzar otra vez en el mismo sentido suma lo que quedaba, como en una tableta; en sentido contrario, no."""
    def flick(ts, r, t, s):
        down(r, ts, 900, 600, t)
        for i in range(1, 7): move(r, ts, 900, 600 + s * 25 * i, t + i / 60)
        up(r, ts, t + 7 / 60)
    r, ts, _ = make(); flick(ts, r, 0, -1); v1 = ts.fling[1]
    ts.tick(0.05); flick(ts, r, 0.2, -1); v2 = ts.fling[1]
    assert v2 < v1 * 1.3 and abs(v2) <= ts.FLING_MAX, (v1, v2)
    ts.tick(0.05); flick(ts, r, 0.5, 1)
    assert 0 < ts.fling[1] < abs(v1) * 1.2


def test_inercia_a_120():
    """La inercia fina va a 120 pasos por segundo y al acabar vuelve a 60: en reposo no cuesta más."""
    r, ts, _ = make(); assert r._frame_s() == 1 / 60
    ts.gain, ts.fling = 1.0, (0.0, 900.0); assert r._frame_s() == 1 / 120
    while ts.fling != (0.0, 0.0): ts.tick(1 / 120)
    assert r._frame_s() == 1 / 60


if __name__ == "__main__":
    bad = 0
    for n, f in list(globals().items()):
        if n.startswith("test_"):
            try: f()
            except Exception as e:  # noqa: BLE001
                bad += 1; print("FALLA", n, "·", type(e).__name__, str(e)[:120])
    print("touch_firme:", "TODO OK" if not bad else f"{bad} fallos"); sys.exit(1 if bad else 0)
