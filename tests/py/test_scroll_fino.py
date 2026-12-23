"""dev.143: scroll fino 1:1 en navegadores Chromium (rueda de alta resolución). python3 tests/py/test_scroll_fino.py"""
import logging, os, sys, tempfile, types

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path.insert(0, ROOT); sys.path.insert(0, os.path.join(ROOT, "py_modules"))
dk = types.ModuleType("decky")
tmp = tempfile.mkdtemp()
for k in ("DECKY_PLUGIN_SETTINGS_DIR", "DECKY_PLUGIN_RUNTIME_DIR", "DECKY_PLUGIN_LOG_DIR", "DECKY_PLUGIN_DIR", "DECKY_HOME", "DECKY_USER_HOME"):
    setattr(dk, k, tmp)
dk.DECKY_USER = "bazzite"; dk.logger = logging.getLogger("t"); dk.emit = lambda *a, **k: None
sys.modules["decky"] = dk
import main


import struct
import qam_pad as q


def drag(gain, dy=-300, steps=20):
    ts = q.TouchScroll((0, 1920), (0, 1080), (1920, 1080), {"ay": 1, "sy": 1, "ax": 0, "sx": 1})
    ts.gain = gain
    ts.feed(q.EV_ABS, q.ABS_MT_TRACKING_ID, 1, 0.0)
    out = []
    for i in range(steps + 1):
        ts.feed(q.EV_ABS, q.ABS_MT_POSITION_X, 900, i / 60)
        ts.feed(q.EV_ABS, q.ABS_MT_POSITION_Y, 800 + dy * i // steps, i / 60)
        out.append(ts.feed(q.EV_SYN, 0, 0, i / 60))
    return ts, out


# sin ganancia (apps no medidas): los clics de siempre
ts, out = drag(0.0)
assert sum(v for v, _h in out) == 300 // 34, out
# Edge a escala 1,25: 300 px de dedo menos la zona muerta (16) → 227 unidades (= 284 px de página), en muchos pasos pequeños y hacia abajo
ts, out = drag(0.8)
assert 225 <= sum(v for v, _h in out) <= 228, sum(v for v, _h in out)
assert sum(1 for v, _h in out if v) >= 18 and max(v for v, _h in out) < 30, out
# la inercia sigue en las mismas unidades
ts.feed(q.EV_ABS, q.ABS_MT_TRACKING_ID, -1, 0.35)
ts.feed(q.EV_SYN, 0, 0, 0.35)
v, _h = ts.tick(1 / 60)
assert v > 5, v


# eventos de la rueda virtual: abajo = negativo; el clic entero se avisa al sumar 120
sent = []
w = q.HiWheel.__new__(q.HiWheel)
w.acc = [0, 0]
w._ev = lambda typ, code, val: sent.append((typ, code, val))
w.scroll(100, 0)
assert sent == [(2, 11, -100), (0, 0, 0)], sent
sent.clear(); w.scroll(30, 0)
assert sent == [(2, 11, -30), (2, 8, -1), (0, 0, 0)], sent
sent.clear(); w.scroll(0, 40)
assert sent == [(2, 12, 40), (0, 0, 0)], sent


# la rueda fina solo se usa si hay ganancia y dispositivo; si no, XTest
class Out:
    def __init__(self): self.c = []
    def wheel(self, v, h): self.c.append((v, h))
    scroll = wheel


r = q.PadRunner.__new__(q.PadRunner)
r._x, r._hi, r._trw = Out(), Out(), {"dedo": 0, "inercia": 0}
t1 = types.SimpleNamespace(gain=0.8); t0 = types.SimpleNamespace(gain=0.0)
r._wheel_out(t1, 12, 0, "dedo"); r._wheel_out(t0, 1, 0, "dedo")
assert r._hi.c == [(12, 0)] and r._x.c == [(1, 0)]


# ganancia según la app de delante
class X:
    def __init__(self, wid): self.wid = wid
    def cardinals(self, name, wid=None): return [self.wid] if name == "GAMESCOPE_FOCUSED_WINDOW" else []


p = main.Plugin()
p._claims_v = {"0x1": "com.microsoft.Edge", "0x2": "org.mozilla.firefox"}
p._desk_opts = lambda: {"com.microsoft.Edge": {"scale": 1.25}}
p._touch_file = lambda: {}
assert abs(p._scroll_gain(X(1)) - 0.8) < 1e-9
# Firefox medido (29-nov): a escala 2,0 una unidad avanza 73,8/120 px → 1,63 unidades por píxel de dedo
p._desk_opts = lambda: {"com.microsoft.Edge": {"scale": 1.25}, "org.mozilla.firefox": {"scale": 2.0}}
assert abs(p._scroll_gain(X(2)) - 120 / 73.8) < 0.01, p._scroll_gain(X(2))
p._claims_v = {"0x1": "com.microsoft.Edge", "0x2": "org.mozilla.firefox", "0x3": "com.stremio.Stremio"}
assert p._scroll_gain(X(3)) == 0.0   # sin medir: clics de siempre
p._touch_file = lambda: {"speed": 1.5}
assert abs(p._scroll_gain(X(1)) - 1.2) < 1e-9
p._touch_file = lambda: {"fine": False}
assert p._scroll_gain(X(1)) == 0.0
print("OK")
