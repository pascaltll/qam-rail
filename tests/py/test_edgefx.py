"""Forma y píxeles de la gota de borde (puros). python3 tests/py/test_edgefx.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_edgefx as f

# perfil: campana centrada, 0 fuera, máximo = profundidad
p = f.profile(521, 260, 100)
assert max(p) == 100 and p[260] == 100 and p[0] == 0 and p[-1] == 0
assert p[200] == p[320] and p[200] < 100            # simétrica
assert f.profile(521, 260, 0) == [0] * 521
assert sum(1 for v in f.profile(521, 260, 100) if v) > sum(1 for v in f.profile(521, 260, 20) if v)   # tirar la ensancha

A = f.ALPHA
def alpha(img, w, x, y): return img[(y * w + x) * 4 + 3]

# izquierda: el alfa empieza en x=0 y llega hasta la profundidad
prof = [0, 3, 6, 3, 0]
img = f.render("left", prof, 8)
assert len(img) == 5 * 8 * 4
assert alpha(img, 8, 0, 2) == A and alpha(img, 8, 4, 2) == A and alpha(img, 8, 5, 2) == A // 2 and alpha(img, 8, 6, 2) == 0
assert alpha(img, 8, 0, 0) == 0
# derecha: espejo
r = f.render("right", prof, 8)
assert alpha(r, 8, 7, 2) == A and alpha(r, 8, 2, 2) == A // 2 and alpha(r, 8, 1, 2) == 0
# arriba/abajo: trasponer el mismo perfil
t = f.render("top", prof, 8)
assert len(t) == 5 * 8 * 4
assert alpha(t, 5, 2, 0) == A and alpha(t, 5, 2, 4) == A and alpha(t, 5, 2, 5) == A // 2 and alpha(t, 5, 2, 6) == 0 and alpha(t, 5, 0, 0) == 0
assert alpha(t, 5, 1, 0) == A and alpha(t, 5, 1, 1) == A and alpha(t, 5, 1, 2) == A // 2 and alpha(t, 5, 1, 3) == 0
b = f.render("bottom", prof, 8)
assert alpha(b, 5, 2, 7) == A and alpha(b, 5, 2, 0) == 0
# arriba/abajo = traspuesta exacta de izquierda (misma gota, también con el suavizado del borde)
big = f.profile(521, 260, 100)
L, T, B = f.render("left", big, 114), f.render("top", big, 114), f.render("bottom", big, 114)
assert len(T) == len(B) == len(L)
for x in (0, 100, 200, 260, 300, 400, 520):
    for y in (0, 1, 50, 98, 99, 100, 113):
        assert L[(x * 114 + y) * 4:(x * 114 + y) * 4 + 4] == T[(y * 521 + x) * 4:(y * 521 + x) * 4 + 4], (x, y)
        assert T[(y * 521 + x) * 4:(y * 521 + x) * 4 + 4] == B[((113 - y) * 521 + x) * 4:((113 - y) * 521 + x) * 4 + 4]
# y la gota de arriba es simétrica y llega hasta la profundidad
row0 = [T[x * 4 + 3] for x in range(521)]
assert row0[260] == A and row0[100] == row0[420] and sum(1 for v in row0 if v) > 300, sum(1 for v in row0 if v)
# premultiplicado: azul = (b,g,r,a) escalado por alfa
assert img[(2 * 8) * 4:(2 * 8) * 4 + 4] == bytes((f.BASE[2] * A // 255, f.BASE[1] * A // 255, f.BASE[0] * A // 255, A))
# con profundidad 0 no se pinta nada
assert set(f.render("left", [0] * 6, 8)) == {0}
assert set(f.render("top", [0] * 6, 8)) == {0}

# ventana: se queda dentro de la pantalla y el dedo cae dentro de ella
for edge in ("left", "right", "top", "bottom"):
    for al in (0, 30, 540, 1000, 1079, 1900):
        x, y, w, h, c = f.geometry(edge, al, (1920, 1080))
        assert 0 <= x and 0 <= y and x + w <= 1920 and y + h <= 1080, (edge, al, x, y, w, h)
        n = h if edge in ("left", "right") else w
        assert -1 <= c <= n + 1 or al > (1080 if edge in ("left", "right") else 1920), (edge, al, c)

# estado: sigue al objetivo y se encoge hasta desaparecer (sin X)
fx = f.EdgeFx(None)
fx._paint = lambda: None
fx._hide = lambda: None
fx.begin("left", 500, 7); fx.update(1.0, 500)
for i in range(60): fx.tick(i * 0.016)
assert fx.depth == f.MAXD
fx.release()
alive = True
for i in range(60, 200):
    alive = fx.tick(i * 0.016)
    if not alive: break
assert not alive and fx.edge is None
print("ok")
