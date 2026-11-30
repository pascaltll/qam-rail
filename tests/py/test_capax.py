"""Parte pura de scripts/capax.py: leer el árbol de X, elegir ventana, nombres, recortes y la orden de ImageMagick. python3 tests/py/test_capax.py"""
import importlib.util, os

spec = importlib.util.spec_from_file_location("capax", os.path.join(os.path.dirname(__file__), "..", "..", "scripts", "capax.py"))
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

ARBOL = '''
xwininfo: Window id: 0x1f2 (the root window) (has no name)

  Root window id: 0x1f2 (the root window) (has no name)
  Parent window id: 0x0 (none)
     21 children:
     0x3400016 "Mozilla Firefox": ("Navigator" "firefox")  1920x1080+0+0  +0+0
        2 children:
        0x340027a "Firefox": ()  10x10+-100+-100  +-100+-100
     0x2600035 "Steam Big Picture Mode": ("steamwebhelper" "steam")  1920x1080+0+0  +0+0
        4 children:
           1 child:
     0x34002fa (has no name): ()  754x1018+930+70  +930+70
     0x800002 "Open Gamepad UI": ("Godot_Engine" "Open Gamepad UI")  1920x1080+320+140  +320+140
'''
vs = m.parsear_arbol(ARBOL)
assert [v["id"] for v in vs] == ["0x3400016", "0x2600035", "0x34002fa", "0x800002"], vs        # solo hijos directos
ff = vs[0]
assert ff["titulo"] == "Mozilla Firefox" and ff["clases"] == ["Navigator", "firefox"] and (ff["w"], ff["h"], ff["x"], ff["y"]) == (1920, 1080, 0, 0)
assert vs[2]["titulo"] == "" and (vs[2]["w"], vs[2]["h"], vs[2]["x"], vs[2]["y"]) == (754, 1018, 930, 70)   # el menú de Firefox, sin nombre
assert vs[3]["x"] == 320
assert m.parsear_arbol("") == [] and m.parsear_arbol(None) == []

# elegir ventana
assert m.elegir_ventana(vs, "0x3400016")["id"] == "0x3400016"
assert m.elegir_ventana(vs, str(0x2600035))["titulo"] == "Steam Big Picture Mode"        # id en decimal
assert m.elegir_ventana(vs, "firefox")["id"] == "0x3400016"                              # por clase
assert m.elegir_ventana(vs, "GAMEPAD")["id"] == "0x800002"                               # sin mayúsculas, por título
assert m.elegir_ventana(vs, "nada") is None and m.elegir_ventana(vs, "") is None
assert m.elegir_ventana(vs, "steam")["id"] == "0x2600035"

# nombres
assert m.nombre_salida("compuesto", "131500") == "capax-131500-compuesto.png"
assert m.nombre_salida("steam", "131500", "teclado abierto!") == "capax-131500-steam-teclado-abierto.png"
assert "/" not in m.nombre_salida("x", "1", "../../etc/passwd") and ".." not in m.nombre_salida("x", "1", "../../etc/passwd")
assert len(m.nombre_salida("x", "1", "a" * 200)) < 60

# recorte y overlay
assert m.parsear_recorte("0, 600,1920,480") == (0, 600, 1920, 480) and m.parsear_recorte("x") is None and m.parsear_recorte("") is None
assert m.overlay_activo("STEAM_OVERLAY(CARDINAL) = 1") is True
assert m.overlay_activo("STEAM_OVERLAY(CARDINAL) = 0") is False
assert m.overlay_activo("STEAM_OVERLAY:  not found.") is False and m.overlay_activo("") is False

# orden de ImageMagick
c = m.argv_componer(["magick"], "gs.png", "steam.png", "out.png", (1920, 1080), 0.6, (0, 540, 1920, 540))
assert c == ["magick", "gs.png", "(", "steam.png", "-resize", "1920x1080!", ")", "-composite", "-crop", "1920x540+0+540", "+repage", "-resize", "60%", "out.png"], c
assert m.argv_componer(["magick"], "a.png", None, "o.png", (0, 0), 1.0) == ["magick", "a.png", "o.png"]
assert "-composite" not in m.argv_componer(["magick"], "a.png", None, "o.png", (0, 0), 0.5)
print("TODO OK test_capax")
