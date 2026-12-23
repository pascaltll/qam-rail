"""Qué apps salen en la mesa y cuáles hay que tratar con cuidado en la capa X. Puro (sin Decky ni X): `classify` da el motivo y `apply` lo junta con lo
que el usuario eligió (`desktop-rules.json`). Nada se borra: lo escondido sigue en «Elegir apps» y lo que está en QAM (favoritas) se ve siempre."""
import os
import re

import qam_desktop

# Del sistema: herramientas de la imagen (Bazzite) y del escritorio, que en Modo Juego no pintan nada o necesitan contraseña de administrador.
SYSTEM_ID = re.compile(r"^(io\.github\.ublue_os\..*|.*bazzite-updater|bazzite-.*|bbrew|btrfs-assistant|cardwire-gui|discourse|org\.gnome\.DiskUtility|firewall-config|"
                       r"rog-control-center|.*rom-properties.*|gparted|.*timeshift.*|.*\.fcitx.*|org\.freedesktop\..*|nvidia-settings|virt-manager)$", re.I)
KDE_KEEP = re.compile(r"^org\.kde\.kdeconnect\.app$", re.I)   # la única del escritorio que se usa desde aquí
# Piezas de Waydroid que no son apps: teclado, servicios y el reinicio del contenedor.
ANDROID_PART = re.compile(r"(inputmethod|\.gms$|container-restart|packageinstaller)", re.I)
SESSION_ID = re.compile(r"(opengamepad-?ui|gamescope|^steam$|plasma(shell|-desktop)|^org\.kde\.kwin|cage|weston|labwc|^sway)", re.I)
# Gestores de juegos (se manejan como una app corriente aunque su categoría sea «Game»).
LAUNCHER = re.compile(r"(hydra|^net\.lutris\.lutris$|heroic|bottles|ludusavi|proton(up|plus|tricks)|pupgui|greenlight|minus_?games|emudeck|rom.?manager|itch|xodus)", re.I)

HIDE = {"kde": "Del escritorio", "sistema": "Del sistema", "sesion": "Lleva su propio escritorio", "pieza": "Pieza de Android"}
RISK = {
    "juego": "Es un juego o un emulador. Aquí el mando mueve el ratón y no pasa por Steam: para jugar, mejor desde la biblioteca.",
    "android": "Las apps de Android necesitan Wayland y Waydroid en marcha. Puede no llegar a verse.",
    "wayland": "Esta app solo admite Wayland. En esta capa puede no llegar a verse.",
    "sesion": "Lleva su propio gestor de ventanas y puede tapar Steam.",
}
MODES = ("auto", "tal-cual", "adaptada")


def flatpak_wayland_only(key: str, home: str, read=None) -> bool:
    """¿El Flatpak declara Wayland y ninguna forma de X11 en sus permisos?"""
    read = read or qam_desktop._read
    for root in ("/var/lib/flatpak/app", os.path.join(home, ".local/share/flatpak/app")):
        text = read(os.path.join(root, key, "current/active/metadata"))
        if text:
            m = re.search(r"^sockets=(.*)$", text, re.M)
            socks = {s for s in (m.group(1).split(";") if m else []) if s}
            return "wayland" in socks and not socks & {"x11", "fallback-x11"}
    return False


def classify(app: dict, d: dict | None, wayland_only=lambda key: False) -> dict:
    """`{hide, risk, plain}` de una app: `hide` clave de HIDE o None, `risk` clave de RISK o None, `plain`: se abre tal cual (sin zoom, oscuro ni tamaño)."""
    key, src, d = str(app.get("key", "")), app.get("source"), d or {}
    cats = {c for c in d.get("Categories", "").split(";") if c}
    run = " ".join(app.get("exec") or [])
    if SESSION_ID.search(key):
        return {"hide": "sesion", "risk": "sesion", "plain": True}
    if "X-WayDroid-App" in cats or key.lower().startswith("waydroid"):
        return {"hide": "pieza" if ANDROID_PART.search(key) else None, "risk": "android", "plain": True}
    hide = None
    if src == "system":
        if not KDE_KEEP.match(key) and ("KDE" in d.get("OnlyShowIn", "").split(";") or key.startswith("org.kde.") or key == "systemsettings"):
            hide = "kde"
        elif SYSTEM_ID.match(key) or "HardwareSettings" in cats or "xdg-terminal-exec" in run:
            hide = "sistema"
    if "/homebrew/qam-apps/" in run:   # app de QAM: ya viene pensada para esta pantalla
        return {"hide": hide, "risk": None, "plain": True}
    if ("Game" in cats or "Emulator" in cats) and not LAUNCHER.search(key) and not LAUNCHER.search(str(app.get("name", ""))):
        return {"hide": hide, "risk": "juego", "plain": True}
    if src == "flatpak" and wayland_only(key):
        return {"hide": hide, "risk": "wayland", "plain": False}
    return {"hide": hide, "risk": None, "plain": False}


def clean(raw) -> dict:
    """`desktop-rules.json`: `show`/`hide` (lo que el usuario cambió), `mode` por app y `ok` (avisos ya aceptados)."""
    raw = raw if isinstance(raw, dict) else {}

    def keys(name):
        v = raw.get(name)
        return list(dict.fromkeys(k for k in v if isinstance(k, str) and 0 < len(k) <= 120))[:300] if isinstance(v, list) else []
    mode = raw.get("mode") if isinstance(raw.get("mode"), dict) else {}
    show = keys("show")
    return {"show": show, "hide": [k for k in keys("hide") if k not in show], "ok": keys("ok"),
            "mode": {k: v for k, v in list(mode.items())[:300] if isinstance(k, str) and len(k) <= 120 and v in MODES[1:]}}


def change(rules: dict, key: str, visible=None, mode=None, accept=None) -> dict:
    r = clean(rules)
    if visible is not None:
        r["show"] = [k for k in r["show"] if k != key] + ([key] if visible else [])
        r["hide"] = [k for k in r["hide"] if k != key] + ([] if visible else [key])
    if mode in MODES:
        r["mode"].pop(key, None)
        if mode != "auto":
            r["mode"][key] = mode
    if accept:
        r["ok"] = [k for k in r["ok"] if k != key] + [key]
    return clean(r)


def is_plain(kind: dict, rules: dict, key: str) -> bool:
    """¿Se abre tal cual? Lo que diga el usuario y, si no dijo nada, lo que pide su tipo."""
    m = rules["mode"].get(key)
    return kind.get("plain", False) if m is None else m == "tal-cual"


def apply(app: dict, kind: dict, rules: dict, pins=()) -> dict:
    """La ficha de la app más lo que necesita la mesa."""
    key = app["key"]
    if key in rules["show"]:
        hidden, why = False, None
    elif key in rules["hide"]:
        hidden, why = True, "La ocultaste tú"
    else:
        hidden = bool(kind["hide"]) and key not in pins
        why = HIDE[kind["hide"]] if hidden else None
    risk = kind["risk"]
    return {**app, "hidden": hidden, "why": why, "plain": is_plain(kind, rules, key), "mode": rules["mode"].get(key, "auto"),
            "warn": RISK[risk] if risk and key not in rules["ok"] else None}
