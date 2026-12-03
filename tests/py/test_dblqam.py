"""dev.180 · doble QAM leído del mando (py_modules/qam_dblqam.py), con la grabación real de la Ally del 3-dic."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_dblqam as q  # noqa: E402

# Grabado en la Ally: dos dobles pulsaciones (InputPlumber: QAM = Guía+A; la 2.ª a veces llega solo como A)
REAL = [(316, 1, 1.008), (304, 1, 1.095), (304, 0, 1.191), (316, 0, 1.215), (304, 1, 1.295), (304, 0, 1.384),
        (316, 1, 3.743), (304, 1, 3.831), (304, 0, 3.927), (316, 0, 4.008), (304, 1, 4.055), (304, 0, 4.151)]


def run(seq, d=None):
    d = d or q.Detector()
    return [t for c, v, t in seq if d.feed(c, v, t) == "double"]


def test_grabacion_real():
    assert run(REAL) == [1.295, 4.055]       # aquí la 2.ª llegó solo como A: se confirma con ella


def test_dos_combinaciones_completas_y_lentas():
    one = [(316, 1, 0.0), (304, 1, 0.08), (304, 0, 0.15), (316, 0, 0.2)]
    assert [round(t, 3) for t in run(one + [(c, v, t + 0.4) for c, v, t in one])] == [0.4]       # 2.º pulso entero: se confirma con la Guía
    assert run(one + [(c, v, t + 1.5) for c, v, t in one]) == []          # lento: dos pulsos sueltos


def test_la_a_normal_no_cuenta():
    assert run([(304, 1, 0.0), (304, 0, 0.1), (304, 1, 0.3)]) == []        # A sin QAM antes
    one = [(316, 1, 0.0), (304, 1, 0.08), (304, 0, 0.15), (316, 0, 0.2)]
    assert run(one + [(304, 1, 0.9)]) == []                                 # A al elegir algo en el panel, más tarde
    assert run([(316, 1, 0.0), (316, 0, 0.1), (316, 1, 0.3), (304, 1, 0.35)]) == []   # botón Guía solo, no es QAM
    one = [(316, 1, 0.0), (304, 1, 0.08), (304, 0, 0.15), (316, 0, 0.2)]
    d = q.Detector()
    assert [d.feed(c, v, t) for c, v, t in one + [(316, 1, 0.4), (304, 1, 0.48), (304, 0, 0.5), (316, 0, 0.55)]] == \
        [None, "press", None, None, "double", None, None, None]                         # la A del 2.º pulso no cuenta otra vez


def test_primer_pulso_avisa():
    d = q.Detector()
    assert [d.feed(c, v, t) for c, v, t in REAL[:5]] == [None, "press", None, None, "double"]


def test_find_pads():
    txt = ('I: Bus=0003\nN: Name="Microsoft X-Box One Elite 2 pad"\nH: Handlers=kbd event16 js1\nB: KEY=7cdb000000000000 0 0 0 0\n\n'
           'I: Bus=0011\nN: Name="AT Translated Set 2 keyboard"\nH: Handlers=sysrq kbd leds event2\nB: KEY=402000000 3803078f800d001 feffffdfffefffff fffffffffffffffe\n')
    assert q.find_pads(txt) == ["/dev/input/event16"]


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
    print("ok")
