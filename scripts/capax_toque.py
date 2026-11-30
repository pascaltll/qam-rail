"""Plantilla: toca el botón ☰ de Firefox por el camino del táctil real (PadRunner + XTest) y mira qué ventanas aparecen y si están pintadas; saca capturas de gamescope.
Uso: python3 -I scripts/capax_toque.py <carpeta> <id-ventana-firefox> <etiqueta> <vueltas>.  MUEVE EL RATÓN Y TOCA LA PANTALLA: pregunta antes y no lo uses mientras Carlos usa el equipo (docs/capa-x.md)."""
import asyncio, os, sys, time, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "py_modules"))
import qam_pad as q, qam_selftest as st
os.environ["DISPLAY"] = ":0"
S = sys.argv[1]; FF = int(sys.argv[2], 0); BTN = (1640, 44)   # carpeta de salida, id de la ventana de Firefox (xwininfo -root -tree)
x = q.XOut(":0", None)
r = q.PadRunner(lambda: set(), None, lambda t: None, lambda: True); r._x = x; r.is_active = True
W, H = x.screen_size()
ts = q.TouchScroll((0, W), (0, H), (W, H)); ts.full = ts.force_full = True; ts.tr = r._tr; r._ts["t"] = ts
fin = st.Finger()
async def pump():
    last = time.monotonic()
    while True:
        n = time.monotonic(); r._pend_run(n)
        tv, th = ts.tick(n - last)
        if tv or th: x.wheel(tv, th); x.flush()
        ts.poll(n); last = n; await asyncio.sleep(1/60)
async def tap(px, py, hold=0.07):
    r._touch_feed(ts, fin.down(px, py), time.monotonic()); await asyncio.sleep(hold); r._touch_feed(ts, fin.up(), time.monotonic())
def wins(): return {w[0]: w for w in x.windows()}
def shot(name): subprocess.run(["import", "-window", hex(FF), f"png:{S}/{name}.png"], stderr=subprocess.DEVNULL)
async def ronda(tag, i):
    base = wins(); await tap(*BTN); t0 = time.monotonic(); out = []
    for dt in (0.1, 0.3, 1.0, 2.0):
        await asyncio.sleep(max(0, t0 + dt - time.monotonic()))
        nuevas = [w for k, w in wins().items() if k not in base]
        out.append(f"{dt}s: " + (", ".join(f"{hex(w[0])} {w[3]}x{w[4]}@{w[1]},{w[2]} or={w[5]} [{x.window_probe(w[0], w[3], w[4])}]" for w in nuevas) or "sin ventanas nuevas"))
        if dt == 1.0 and i < 2: subprocess.run(["gamescopectl", "screenshot", f"{S}/gs-{tag}-{i}.png"], stderr=subprocess.DEVNULL)
    print(f"{tag} #{i} título={x.window_title(FF)[:30]!r} cursor={x.cursor_name()}"); [print("   ", o) for o in out]
    x.key("Escape"); x.flush(); await asyncio.sleep(0.6)
async def main():
    p = asyncio.ensure_future(pump()); fase = sys.argv[3]
    for i in range(int(sys.argv[4])): await ronda(fase, i)
    p.cancel()
asyncio.run(main())
