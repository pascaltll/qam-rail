"""Qué apps salen en la mesa y cuáles se tratan con cuidado. python3 tests/py/test_apprules.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_apprules as R


def k(key, source="system", cats="", only="", run="x", wl=False):
    return R.classify({"key": key, "source": source, "exec": run.split()}, {"Categories": cats, "OnlyShowIn": only}, lambda _k: wl)


# del escritorio y del sistema: fuera; lo mismo instalado por el usuario (Flatpak), dentro
for key, cats in (("org.kde.dolphin", "Qt;KDE;System;"), ("systemsettings", "Qt;KDE;Settings;"), ("org.kde.plasma-systemmonitor", "")):
    assert k(key, cats=cats)["hide"] == "kde", key
assert k("org.kde.kdeconnect.app", cats="Qt;KDE;Network")["hide"] is None
assert k("org.kde.haruna", "flatpak", "Qt;KDE;Video;")["hide"] is None
assert k("btrfs-assistant")["hide"] == "sistema" and k("bbrew", run="/usr/bin/xdg-terminal-exec brew")["hide"] == "sistema"
assert k("cosa", run="/usr/bin/xdg-terminal-exec cosa")["hide"] == "sistema"
assert k("io.github.kolunmi.Bazaar", cats="GTK;Utility;") == {"hide": None, "risk": None, "plain": False}
# con cuidado
assert k("Steam ROM Manager", cats="Game;") == {"hide": None, "risk": None, "plain": False}
assert k("opengamepadui")["hide"] == "sesion"
assert k("waydroid.com.instagram.android", cats="X-WayDroid-App;") == {"hide": None, "risk": "android", "plain": True}
assert k("waydroid.com.google.android.inputmethod.latin", cats="X-WayDroid-App;")["hide"] == "pieza"
assert k("org.ppsspp.PPSSPP", "flatpak", "Game;Emulator;")["risk"] == "juego"
assert k("hydra", "appimage", "Game;")["risk"] is None and k("net.lutris.Lutris", "flatpak", "Game;")["risk"] is None
assert k("net.lutris.reanimal-2", cats="Game")["risk"] == "juego"
assert k("minitube", run="/home/u/homebrew/qam-apps/ytmini/launcher.sh") == {"hide": None, "risk": None, "plain": True}
assert k("a.b.C", "flatpak", wl=True)["risk"] == "wayland"
meta = lambda s: lambda p: f"[Context]\nshared=network;\nsockets={s}\n"
assert R.flatpak_wayland_only("a", "/h", meta("wayland;pulseaudio;")) and not R.flatpak_wayland_only("a", "/h", meta("wayland;fallback-x11;"))
assert not R.flatpak_wayland_only("a", "/h", lambda p: None)

# lo que elige el usuario manda; una favorita se ve siempre
app, kde = {"key": "org.kde.dolphin", "name": "Dolphin"}, k("org.kde.dolphin")
r = R.clean(None)
assert R.apply(app, kde, r)["hidden"] and R.apply(app, kde, r)["why"] == "Del escritorio"
assert not R.apply(app, kde, r, ["org.kde.dolphin"])["hidden"]
r = R.change(r, "org.kde.dolphin", visible=True)
assert not R.apply(app, kde, r)["hidden"]
r = R.change(r, "org.kde.dolphin", visible=False)
assert R.apply(app, kde, r, ["org.kde.dolphin"]) | {} and R.apply(app, kde, r)["why"] == "La ocultaste tú" and r["show"] == []
psp, juego = {"key": "psp", "name": "PSP"}, k("psp", cats="Emulator;")
assert R.apply(psp, juego, r)["warn"] and R.apply(psp, juego, r)["plain"]
r = R.change(R.change(r, "psp", accept=True), "psp", mode="adaptada")
assert R.apply(psp, juego, r)["warn"] is None and not R.apply(psp, juego, r)["plain"]
assert R.change(r, "psp", mode="auto")["mode"] == {} and R.change(r, "psp", mode="raro") == r
assert R.clean({"show": ["a", 3, "a"], "hide": ["a", "b"], "mode": {"a": "x"}, "ok": "no"}) == {"show": ["a"], "hide": ["b"], "ok": [], "mode": {}}
print("test_apprules OK")
