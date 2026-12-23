"""Aspecto con el que se abren las apps: oscuro como el panel y zoom del modo tableta. python3 tests/py/test_look.py"""
import asyncio, json, logging, os, sys, tempfile, types
ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path[:0] = [ROOT, os.path.join(ROOT, "py_modules")]
dk = types.ModuleType("decky"); tmp = tempfile.mkdtemp()
for k in ("DECKY_PLUGIN_SETTINGS_DIR", "DECKY_PLUGIN_RUNTIME_DIR", "DECKY_PLUGIN_LOG_DIR", "DECKY_PLUGIN_DIR", "DECKY_HOME", "DECKY_USER_HOME"):
    setattr(dk, k, tmp)
dk.DECKY_USER = "bazzite"; dk.logger = logging.getLogger("t"); dk.emit = lambda *a, **k: None
sys.modules["decky"] = dk
import main, qam_look as L

off = L.clean(None)
assert off == {"follow": True, "qam_dark": False, "zoom": 1.5, "tablet": False}
assert L.clean({"zoom": "x"})["zoom"] == 1.5 and L.clean({"zoom": 1.6})["zoom"] == 1.5 and L.clean({"zoom": float("nan")})["zoom"] == 1.5
on = L.clean({"qam_dark": True, "tablet": True})

# sin modo tableta ni panel oscuro no cambia nada
for src, chromium in (("system", False), ("flatpak", False), ("appimage", True)):
    assert L.apply(["/x", "a"], off, src, chromium) == (["/x", "a"], {})
# Electron: solo opciones (los juegos que abra Hydra no heredan variables)
assert L.apply(["/h.appimage", "--no-sandbox"], on, "appimage", True) == (["/h.appimage", "--no-sandbox", "--force-dark-mode", "--force-device-scale-factor=1.5"], {})
# el zoom que el usuario puso a un navegador manda
assert L.apply(["/e", "--force-device-scale-factor=1.25"], on, "flatpak", True, own_scale=True)[0] == ["/e", "--force-device-scale-factor=1.25", "--force-dark-mode"]
# app del sistema: variables
env = L.apply(["/usr/bin/dolphin"], on, "system", False)[1]
assert env == {"ADW_DEBUG_COLOR_SCHEME": "prefer-dark", "GTK_THEME": "Adwaita:dark", "QT_QPA_PLATFORMTHEME": "gtk3", "QT_SCALE_FACTOR": "1.5", "GDK_SCALE": "2", "GDK_DPI_SCALE": "0.75"}, env
assert L.env_for({**on, "zoom": 1.25}, "system")["GDK_DPI_SCALE"] == "1.25" and "GDK_SCALE" not in L.env_for({**on, "zoom": 1.25}, "system")
# Flatpak: dentro de la orden; los de GNOME (libadwaita), sin GTK_THEME
argv, env = L.apply(["/usr/bin/flatpak", "run", "--branch=stable", "it.mijorus.gearlever"], on, "flatpak", False, "org.gnome.Platform/x86_64/50")
assert env == {} and argv[2] == "--env=ADW_DEBUG_COLOR_SCHEME=prefer-dark" and argv[-1] == "it.mijorus.gearlever" and not any("GTK_THEME" in a for a in argv), argv
# «seguir al panel» apagado
assert not L.is_dark({**on, "follow": False})

user = "[Colors:View]\nBackgroundNormal=255,255,255\n\n[General]\nColorScheme=BreezeClassic\nfont=Noto Sans,11\n[KDE]\nx=1"
dark = L.dark_kdeglobals(user, "[ColorEffects:Disabled]\nColor=1\n[Colors:View]\nBackgroundNormal=20,22,24\n[General]\nName=Breeze Dark\n")
assert "255,255,255" not in dark and "20,22,24" in dark and "font=Noto Sans,11" in dark and "ColorScheme=BreezeDark" in dark and "Name=Breeze" not in dark and "[KDE]\nx=1\n" in dark


async def go():
    p = main.Plugin()
    assert (await p.desktop_look(qam_dark=True))["tablet"] is False
    r = await p.desktop_look(tablet=True)          # cambiar una cosa no borra las demás
    assert r["ok"] and r["qam_dark"] and r["tablet"] and r["zoom"] == 1.5
    pl = {"argv": ["/x/a.AppImage", "--no-sandbox"], "source": "appimage", "browser": None}
    assert p._dress("hydra", pl) == {} and "--force-device-scale-factor=1.5" in pl["argv"]
    # el scroll fino divide por el zoom real con el que se abrió el navegador
    class X:
        def cardinals(self, *a): return []
    p._front_wid = lambda x: 1; p._front_key = lambda w: "org.chromium.Chromium"
    assert p._scroll_gain(X()) == 1.0
    pl = {"argv": ["/usr/bin/flatpak", "run", "org.chromium.Chromium"], "source": "flatpak", "browser": "chromium"}
    p._dress("org.chromium.Chromium", pl)
    assert abs(p._scroll_gain(X()) - 1 / 1.5) < 1e-9
    # si el aspecto falla, la app se abre igual y con su orden de siempre
    L.apply, real = (lambda *a, **k: 1 / 0), L.apply
    pl = {"argv": ["/x"], "source": "system", "browser": None}
    assert p._dress("z", pl) == {} and pl["argv"] == ["/x"]
    L.apply = real

asyncio.run(go())
print("test_look OK")
