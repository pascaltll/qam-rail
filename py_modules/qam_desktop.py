"""Descubrimiento de apps de escritorio para la pestaña «Steam» de Apps (0.52 a; diseño en APPS-STEAM.md).
Solo LEE archivos .desktop y cabeceras de AppImage: nunca ejecuta nada. Sin dependencias de Decky."""
import hashlib
import os
import re
import shlex

GROUPS = [
    ("Navegadores", ("WebBrowser",)),
    ("Multimedia", ("AudioVideo", "Audio", "Video", "Player")),
    ("Juegos y emuladores", ("Game", "Emulator")),
    ("Oficina", ("Office",)),
    ("Desarrollo", ("Development",)),
    ("Herramientas", ("Utility", "System", "Settings", "Network")),
]
OTHER = "Otras"
# Cosas que no tienen sentido (o son peligrosas) lanzadas desde la pantalla de juego.
EXCLUDE_ID = re.compile(r"^(steam|valve\.steam|com\.valvesoftware\.steam|qam-?rail|decky|.*decky.*loader|return-?to-?gaming-?mode|steamos-.*|org\.kde\.discover.*)$", re.I)
EXCLUDE_NAME = re.compile(r"(volver al modo|return to gaming|instalar steamos|install steamos|decky|qam rail|^steam$)", re.I)
# Accesos que Steam crea para sus juegos (Exec «steam steam://rungameid/N», steam_app_N.desktop…): ya están en la biblioteca, aquí sobran.
STEAM_GAME_ID = re.compile(r"^(steam_app_\d+|steam_icon_\d+|.*-steam-\d+)$", re.I)
FLATPAK_DIRS = ("/var/lib/flatpak/exports/share/applications", "~/.local/share/flatpak/exports/share/applications")
SYSTEM_DIRS = ("/usr/share/applications", "~/.local/share/applications")
APPIMAGE_DIRS = ("~/AppImages", "~/Applications")   # [H] la de Gear Lever por defecto es ~/AppImages
BAD_EXEC = re.compile(r"[;&|<>`$()]")
MAX_DESKTOP_BYTES = 64 * 1024


def parse_desktop(text: str) -> dict:
    """Claves de [Desktop Entry] (sin traducciones: «Name[es]» se ignora)."""
    out, inside = {}, False
    for raw in (text or "").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("["):
            inside = line == "[Desktop Entry]"
            continue
        if inside and "=" in line:
            k, v = line.split("=", 1)
            k = k.strip()
            if "[" not in k and k not in out:
                out[k] = v.strip()
    return out


def clean_exec(exec_line: str):
    """Exec → lista de argumentos sin códigos %U %f… Devuelve None si trae operadores de shell (no se lanza)."""
    s = (exec_line or "").strip()
    if not s:
        return None
    try:
        parts = shlex.split(s.replace("%%", "\0"))
    except ValueError:
        return None
    argv = []
    for p in parts:
        if re.fullmatch(r"%[fFuUdDnNickvm]", p) or p in ("@@", "@@u", "@@f", "--file-forwarding"):
            continue  # códigos de campo y marcas de reenvío de archivos de Flatpak (sin archivos no hacen falta)
        p = re.sub(r"%[fFuUdDnNickvm]", "", p).replace("\0", "%")
        if p:
            argv.append(p)
    if not argv or any(BAD_EXEC.search(a) for a in argv):
        return None
    return argv


def group_of(categories: str) -> str:
    cats = {c for c in (categories or "").split(";") if c}
    for name, keys in GROUPS:
        if cats & set(keys):
            return name
    return OTHER


def is_appimage(path: str) -> bool:
    """ELF con la marca «AI\\x02» (tipo 2) o «AI\\x01» (tipo 1) en el offset 8."""
    try:
        with open(path, "rb") as fh:
            head = fh.read(12)
    except OSError:
        return False
    return len(head) >= 11 and head[:4] == b"\x7fELF" and head[8:10] == b"AI" and head[10] in (1, 2)


def appimage_of(argv) -> str | None:
    """Ruta del AppImage que abre esta orden, también detrás de «env VAR=valor …» (así los escribe Gear Lever); None si no es un AppImage."""
    rest = list(argv)
    if rest and os.path.basename(rest[0]) == "env":
        rest = rest[1:]
        while rest and re.match(r"[A-Za-z_]\w*=", rest[0]):
            rest.pop(0)
    p = rest[0] if rest else ""
    return p if os.path.isabs(p) and (p.lower().endswith(".appimage") or is_appimage(p)) else None


def _flatpak_id(argv):
    if len(argv) >= 3 and os.path.basename(argv[0]) == "flatpak" and argv[1] == "run":
        ids = [a for a in argv[2:] if not a.startswith("-") and "." in a]
        return ids[0] if ids else None
    return None


def is_steam_game(base: str, argv, d: dict) -> bool:
    """¿Es un acceso a un juego de Steam? (steam_app_N, Exec «steam steam://…» o «steam -applaunch N», o Steam en sus claves)."""
    if STEAM_GAME_ID.match(base or ""):
        return True
    if any(str(a).lower().startswith("steam://") for a in argv):
        return True
    if argv and os.path.basename(argv[0]) in ("steam", "steam.sh") and any(a in ("-applaunch", "-silent") or a.startswith("steam:") for a in argv[1:]):
        return True
    return bool(re.search(r"(^|;)Steam(;|$)", d.get("Keywords", "") + ";" + d.get("X-KDE-Keywords", ""))) and "Game" in d.get("Categories", "") and bool(argv) and os.path.basename(argv[0]).startswith("steam")


def entry_from_desktop(path: str, text: str, home: str | None = None):
    """Un .desktop → ficha o (None, motivo). No hace E/S salvo comprobar si el destino es un AppImage."""
    d = parse_desktop(text)
    base = os.path.splitext(os.path.basename(path))[0]
    if d.get("Type", "Application") != "Application":
        return None, "no es una aplicación"
    if d.get("NoDisplay", "").lower() == "true" or d.get("Hidden", "").lower() == "true":
        return None, "oculta"
    if d.get("Terminal", "").lower() == "true":
        return None, "necesita terminal"
    only, notin = [x for x in d.get("OnlyShowIn", "").split(";") if x], [x for x in d.get("NotShowIn", "").split(";") if x]
    if only and "KDE" not in only:
        return None, "solo para otro escritorio"
    if "KDE" in notin:
        return None, "no para KDE"
    name = d.get("Name", "").strip()
    argv = clean_exec(d.get("Exec", ""))
    if not name or argv is None:
        return None, "sin nombre o con Exec no permitido"
    fid = _flatpak_id(argv)
    if is_steam_game(base, argv, d):
        return None, "juego de Steam"
    if EXCLUDE_ID.match(fid or base) or EXCLUDE_NAME.search(name):
        return None, "excluida"
    target = argv[0].replace("~", home, 1) if (home and argv[0].startswith("~")) else argv[0]
    if fid:
        source, key = "flatpak", fid
    elif os.path.isabs(target) and (target.lower().endswith(".appimage") or is_appimage(target)):
        source, key = "appimage", "ai-" + hashlib.sha1(target.encode()).hexdigest()[:12]
        argv = [target] + argv[1:]
    elif appimage_of(argv):   # Gear Lever escribe «env DESKTOPINTEGRATION=1 /ruta/x.appimage»; la clave sigue siendo la de siempre (favoritas y atajos la usan)
        source, key = "appimage", base
    else:
        source, key = "system", base
    return {"key": key, "name": name, "source": source, "exec": argv, "icon": d.get("Icon") or None,
            "group": group_of(d.get("Categories", "")), "desktop": path}, None


OLD_FILE = re.compile(r"(\.old|_old|\.bak|\.tmp|\.part)$", re.I)


def norm_name(name: str) -> str:
    """Nombre para comparar duplicados: «ES-DE», «ES DE.AppImage» y «esde.appimage» son la misma app."""
    n = re.sub(r"\.?appimage", "", name.lower())
    return re.sub(r"[^a-z0-9]", "", n)


def entry_from_appimage(path: str):
    """AppImage suelto (sin .desktop): nombre = archivo sin extensión ni versión."""
    name = re.sub(r"[-_.](x86_64|amd64|aarch64|linux)\b.*$", "", os.path.splitext(os.path.basename(path))[0], flags=re.I)
    name = re.sub(r"[-_]v?\d+(\.\d+)+.*$", "", name).replace("_", " ").replace("-", " ").strip() or os.path.basename(path)
    return {"key": "ai-" + hashlib.sha1(path.encode()).hexdigest()[:12], "name": name, "source": "appimage", "exec": [path],
            "icon": None, "group": OTHER, "desktop": None}


def scan(home: str, extra_appimage_dirs=(), read=None, listdir=None, isfile=None, dirs=None):
    """Recorre las carpetas y devuelve {"apps": [...], "omitidas": n, "motivos": {motivo: n}}.
    `read/listdir/isfile/dirs` se pueden inyectar (pruebas). Prioridad: Flatpak > carpeta del usuario > sistema."""
    read = read or _read
    listdir = listdir or (lambda p: sorted(os.listdir(p)) if os.path.isdir(p) else [])
    isfile = isfile or os.path.isfile
    ex = lambda p: p.replace("~", home, 1) if p.startswith("~") else p
    found, motivos, omitidas = {}, {}, 0

    def add(e):
        cur = found.get(e["key"])
        if cur is None or (e["source"] == "flatpak" and cur["source"] != "flatpak"):
            found[e["key"]] = e

    for folder in [ex(p) for p in (FLATPAK_DIRS + SYSTEM_DIRS if dirs is None else dirs)]:
        for fn in listdir(folder):
            if not fn.endswith(".desktop"):
                continue
            path = os.path.join(folder, fn)
            text = read(path)
            if text is None:
                omitidas += 1; motivos["ilegible"] = motivos.get("ilegible", 0) + 1
                continue
            e, why = entry_from_desktop(path, text, home)
            if e:
                add(e)
            elif why not in ("oculta", "excluida", "necesita terminal", "no es una aplicación", "solo para otro escritorio", "no para KDE"):
                omitidas += 1; motivos[why] = motivos.get(why, 0) + 1
    known = {(appimage_of(e["exec"]),) for e in found.values() if e["source"] == "appimage"}
    for folder in [ex(p) for p in APPIMAGE_DIRS] + [ex(p) for p in extra_appimage_dirs]:
        for fn in listdir(folder):
            path = os.path.join(folder, fn)
            if OLD_FILE.search(fn):   # copias de seguridad («esde.appimage_3.4.0.OLD», «rpcs3.AppImage_old»…): no son apps
                continue
            if isfile(path) and (fn.lower().endswith(".appimage") or is_appimage(path)) and (path,) not in known:
                add(entry_from_appimage(path)); known.add((path,))
    # Mismo nombre (p. ej. Firefox de Flatpak y el del sistema): se queda el de mayor prioridad.
    rank = {"flatpak": 0, "appimage": 1, "system": 2}
    best = {}
    for e in found.values():
        k = norm_name(e["name"])
        # Mismo nombre: gana Flatpak; luego la que viene de un .desktop (tiene icono y grupo) sobre el archivo suelto; luego AppImage > sistema.
        sc = lambda x: (x["source"] != "flatpak", x.get("desktop") is None, rank[x["source"]])
        if k not in best or sc(e) < sc(best[k]):
            best[k] = e
    apps = sorted(best.values(), key=lambda e: (e["group"] == OTHER, e["group"], e["name"].lower()))
    return {"apps": apps, "omitidas": omitidas, "motivos": motivos}


def _read(path: str):
    try:
        with open(path, "rb") as fh:
            return fh.read(MAX_DESKTOP_BYTES).decode("utf-8")
    except (OSError, UnicodeDecodeError):
        return None


# ---- Lanzamiento (0.54): navegadores a pantalla completa y atajo de Steam ----
CHROMIUM_RE = re.compile(r"(chrome|chromium|msedge|microsoft-edge|edge|brave|vivaldi|opera|thorium|ungoogled)", re.I)
FIREFOX_RE = re.compile(r"(firefox|librewolf|zen|waterfox|floorp)", re.I)
FULLSCREEN_FLAG = "--start-fullscreen"
# Apps sin opción de línea de órdenes para arrancar a pantalla completa (Stremio la rechaza): se les pulsa la tecla de pantalla completa una vez al abrir.
AUTO_FS = ((re.compile(r"stremio", re.I), "F11"),)


def auto_fullscreen_key(key: str, name: str = ""):
    """Tecla que se manda UNA vez a una app recién abierta para ponerla a pantalla completa, o None si no hay."""
    hay = f"{key} {name}"
    for rx, k in AUTO_FS:
        if rx.search(hay):
            return k
    return None


def browser_kind(app: dict):
    """«chromium» | «firefox» | «other» para una app del grupo Navegadores; None si no es un navegador."""
    if app.get("group") != "Navegadores":
        return None
    hay = " ".join([str(app.get("key", "")), str(app.get("name", "")), " ".join(app.get("exec") or [])])
    if CHROMIUM_RE.search(hay):
        return "chromium"
    if FIREFOX_RE.search(hay):
        return "firefox"
    return "other"


def is_browser_key(key: str) -> bool:
    """¿La clave de la app es la de un navegador (Chromium/Firefox y derivados)?"""
    return bool(key and (CHROMIUM_RE.search(key) or FIREFOX_RE.search(key)))


def launch_plan(app: dict, which=None, home: str = "", fullscreen: bool = True) -> dict:
    """Cómo se lanza: argv completo y, para el atajo de Steam, ejecutable + opciones + carpeta de inicio.
    Solo se añaden opciones que la app documenta: `--start-fullscreen` en los navegadores de la familia Chromium
    (Firefox no tiene una opción fiable y depende de gamescope). Sin shell: todo va como lista de argumentos."""
    import shutil
    which = which or shutil.which
    argv = [str(a) for a in (app.get("exec") or [])]
    if not argv:
        raise ValueError("la app no tiene orden de lanzamiento")
    kind = browser_kind(app)
    fs = bool(fullscreen and kind == "chromium")
    if fs and FULLSCREEN_FLAG not in argv:
        argv.append(FULLSCREEN_FLAG)
    exe = argv[0] if os.path.isabs(argv[0]) else (which(argv[0]) or argv[0])
    place = appimage_of([exe] + argv[1:]) or exe   # con «env …» la carpeta es la del AppImage, no /usr/bin
    return {"argv": [exe] + argv[1:], "exe": exe, "args": shlex.join(argv[1:]), "dir": os.path.dirname(place) if os.path.isabs(place) else (home or "/"),
            "fullscreen": fs, "browser": kind}


SCALES = (1.0, 1.25, 1.5, 1.75, 2.0)


def clean_opts(raw) -> dict:
    """Ajustes de lanzamiento de un navegador: `scale` (zoom de la interfaz, 1,0–2,0 en pasos de 0,25), `touch` (eventos táctiles)
    `fullscreen` (Chromium: pantalla completa, que oculta las pestañas, o ventana maximizada) y `native` (Chromium: toque real, sin traducir)."""
    raw = raw if isinstance(raw, dict) else {}
    try:
        sc = float(raw.get("scale", 1.0))
    except (TypeError, ValueError):
        sc = 1.0
    sc = min(SCALES, key=lambda x: abs(x - sc)) if sc == sc else 1.0
    return {"scale": sc, "touch": bool(raw.get("touch", False)), "fullscreen": bool(raw.get("fullscreen", True)),
            "native": bool(raw.get("native", False))}


def apply_opts(argv: list, kind, opts: dict) -> list:
    """Ajustes de lanzamiento por línea de órdenes (solo Chromium/Edge): `--force-device-scale-factor`, `--touch-events=enabled`, y
    `--start-maximized` en lugar de `--start-fullscreen` (se ven las pestañas). Firefox no admite opciones para esto: va en `user.js` del perfil."""
    o = clean_opts(opts)
    out = list(argv)
    if kind != "chromium":
        return out
    if not o["fullscreen"]:
        out = [a for a in out if a != FULLSCREEN_FLAG] + ["--start-maximized"]
    if o["scale"] != 1.0:
        out.append(f"--force-device-scale-factor={o['scale']:g}")
    if o["touch"]:
        out.append("--touch-events=enabled")
    return out


UJ_BEGIN, UJ_END = "// >>> qam-rail (no editar este bloque)", "// <<< qam-rail"


def userjs_block(opts: dict) -> str:
    """Bloque para `user.js` de Firefox: zoom de toda la interfaz (`layout.css.devPixelsPerPx`) y eventos táctiles. Siempre explícito (1,0 = valor por defecto)."""
    o = clean_opts(opts)
    px = "-1.0" if o["scale"] == 1.0 else f"{o['scale']:g}"
    return f'{UJ_BEGIN}\nuser_pref("layout.css.devPixelsPerPx", "{px}");\nuser_pref("dom.w3c_touch_events.enabled", {1 if o["touch"] else 2});\n{UJ_END}\n'


def merge_userjs(text: str, block: str) -> str:
    """Sustituye nuestro bloque en un `user.js` (o lo añade al final) sin tocar el resto."""
    text = text or ""
    i = text.find(UJ_BEGIN)
    if i >= 0:
        j = text.find(UJ_END, i)
        if j >= 0:
            text = text[:i] + text[j + len(UJ_END):].lstrip("\n")
    return (text.rstrip("\n") + "\n" if text.strip() else "") + block


def firefox_profiles(home: str) -> list:
    """Carpetas de perfil de Firefox (Flatpak, nativo, snap) leyendo `profiles.ini`: el perfil por defecto de cada instalación."""
    import configparser
    out = []
    for root in (os.path.join(home, ".var/app/org.mozilla.firefox/.mozilla/firefox"), os.path.join(home, ".mozilla/firefox"),
                 os.path.join(home, "snap/firefox/common/.mozilla/firefox")):
        ini = os.path.join(root, "profiles.ini")
        if not os.path.isfile(ini):
            continue
        cp = configparser.RawConfigParser()
        try:
            cp.read(ini, encoding="utf-8")
        except (configparser.Error, OSError):
            continue
        paths = []
        for sec in cp.sections():
            if sec.startswith("Install") and cp.has_option(sec, "Default"):
                paths.append((cp.get(sec, "Default"), True))
        if not paths:
            for sec in cp.sections():
                if sec.startswith("Profile") and cp.has_option(sec, "Path") and cp.get(sec, "Default", fallback="0") == "1":
                    paths.append((cp.get(sec, "Path"), cp.get(sec, "IsRelative", fallback="1") == "1"))
        for pth, rel in paths:
            d = os.path.normpath(os.path.join(root, pth) if rel or not os.path.isabs(pth) else pth)
            if d.startswith(root) and d not in out:
                out.append(d)
    return out


ICON_SIZES = ("512x512", "256x256", "128x128", "64x64", "48x48")
ICON_SIZES_SMALL = ("64x64", "48x48", "128x128", "96x96", "256x256")


def icon_path(icon: str | None, home: str, isfile=os.path.isfile, sizes: tuple = ICON_SIZES):
    """Ruta de archivo del icono si es absoluta o se encuentra en los temas habituales (hicolor); si no, None.
    `sizes`: tamaños a probar, por orden (las listas piden los pequeños: pesan menos)."""
    if not icon:
        return None
    if os.path.isabs(icon):
        return icon if isfile(icon) else None
    roots = ("/usr/share/icons/hicolor", "/var/lib/flatpak/exports/share/icons/hicolor", os.path.join(home, ".local/share/flatpak/exports/share/icons/hicolor"),
             os.path.join(home, ".local/share/icons/hicolor"))
    for size in sizes:
        for root in roots:
            for ext in ("png", "svg"):
                p = os.path.join(root, size, "apps", f"{icon}.{ext}")
                if isfile(p):
                    return p
    if icon:
        for root in roots:  # iconos vectoriales (Flatpak y sistema los traen en scalable)
            p = os.path.join(root, "scalable", "apps", f"{icon}.svg")
            if isfile(p):
                return p
    return None


def clean_registry(raw) -> dict:
    """Registro de atajos NUESTROS (clave de la app → {appid, name, source, added}). Descarta lo mal formado."""
    out = {}
    if not isinstance(raw, dict):
        return out
    for k, v in raw.items():
        if not isinstance(k, str) or not isinstance(v, dict) or len(k) > 120:
            continue
        appid = v.get("appid")
        if isinstance(appid, bool) or not isinstance(appid, (int, float)):
            continue
        out[k] = {"appid": int(appid), "name": str(v.get("name", ""))[:120], "source": str(v.get("source", ""))[:20], "added": int(v.get("added") or 0)}
    return out


_XWIN = re.compile(r'^\s*(0x[0-9a-fA-F]+)\s+(?:"(.*?)"|\(has no name\)):\s*\((.*?)\)\s+(\d+)x(\d+)\+(-?\d+)\+(-?\d+)')


def parse_xwininfo(text: str) -> list:
    """Salida de `xwininfo -root -children` → ventanas {id, title, classes, w, h}. Para encontrar las ventanas nuevas de una app."""
    out = []
    for line in (text or "").splitlines():
        m = _XWIN.match(line)
        if not m:
            continue
        out.append({"id": m.group(1), "title": m.group(2) or "", "classes": re.findall(r'"([^"]*)"', m.group(3)), "w": int(m.group(4)), "h": int(m.group(5))})
    return out


def windows_to_tag(now: list, before_ids: set, known_classes: set, min_size: int = 200) -> list:
    """Ventanas a las que poner STEAM_GAME: grandes y (nuevas, o de una clase que ya vimos abrir esta app)."""
    pick = []
    for w in now:
        if w["w"] < min_size or w["h"] < min_size:
            continue
        cls = {c for c in w["classes"] if c}
        if w["id"] not in before_ids or (cls & known_classes):
            pick.append(w)
    return pick


BASELAYER = "GAMESCOPECTRL_BASELAYER_APPID"


def parse_steam_game(text: str) -> int | None:
    """`xprop -id <ventana> STEAM_GAME` → número, o None si la ventana no tiene la propiedad."""
    m = re.search(r"STEAM_GAME\(CARDINAL\)\s*=\s*(\d+)", text or "")
    return int(m.group(1)) if m else None


def key_token(key: str) -> str:
    """Palabra que identifica la app en la clase de sus ventanas: el último trozo de la clave («com.microsoft.Edge» → «edge»), o «» si es demasiado corto."""
    parts = [p for p in re.split(r"[^a-z0-9]+", str(key).lower()) if p]
    return parts[-1] if parts and len(parts[-1]) >= 4 else ""


def class_owner(classes: list, key: str, others) -> str:
    """De quién parece una ventana por su clase: «mine» (la de esta app), «other» (la de otra app conocida) o «unknown» (de ninguna conocida: apps propias,
    clases raras). (dev.127) Un vigilante de marcado recoge ventanas nuevas de cualquier clase durante ~20 s; si abres Firefox y Edge a la vez, cada
    uno se llevaba ventanas del otro."""
    cls = " ".join(c or "" for c in classes).lower()
    mine = key_token(key)
    if mine and mine in cls:
        return "mine"
    return "other" if any(t and t in cls for t in (key_token(o) for o in others if o != key)) else "unknown"


def belongs_elsewhere(classes: list, key: str, others) -> bool:
    return class_owner(classes, key, others) == "other"


def foreign_tag(cur: int | None, mine: int) -> bool:
    """¿La ventana ya pertenece a OTRA app? (dev.127) Una ventana con STEAM_GAME distinto del nuestro no se vuelve a marcar: antes, abrir Stremio
    se llevaba la ventana de Firefox (clase conocida por haberla visto «nueva») y la capa base saltaba entre las dos apps cada segundo."""
    return cur is not None and cur != 0 and cur != mine


def app_gameid(key: str) -> int:
    """Número de app propio (≠ 769 y ≠ el de ningún juego real) con el que se marca la ventana de una app de escritorio. Estable por clave."""
    import hashlib
    return 1_100_000_000 + int(hashlib.sha1(str(key).encode()).hexdigest()[:7], 16) % 900_000_000


def parse_baselayer(text: str) -> list:
    """`xprop -root GAMESCOPECTRL_BASELAYER_APPID` → lista de números (la primera app con ventana es la que gamescope muestra)."""
    m = re.search(r"=\s*([0-9,\s]+)\s*$", (text or "").strip())
    return [int(x) for x in re.findall(r"\d+", m.group(1))] if m else []


def baselayer_with(cur: list, appid: int) -> list:
    """Nuestra app primero y lo que Steam tenía después (Steam queda de reserva)."""
    return [appid] + [x for x in cur if x != appid]


def baselayer_without(cur: list, appid: int) -> list:
    return [x for x in cur if x != appid]

