#!/usr/bin/env python3
"""Capturas de la capa X: ver lo que ve el usuario (o cada capa por separado) para trabajar el diseño y comprobar resultados, sin tocar la pantalla.
Uso:  python3 scripts/capax.py [modo] [--escala 0.6] [--recorte x,y,w,h] [--nombre etiqueta]
Modos:
  (sin modo) / --compuesto   lo que ve el usuario: lo que gamescope compone (la app de escritorio y sus menús) + la interfaz de Steam encima si el overlay está
                             arriba (teclado grande, panel). gamescope NO incluye la interfaz de Steam en su captura (comprobado el 25-nov con el teclado
                             abierto), así que se pide por CDP con fondo transparente y se superpone.
  --gamescope                solo lo que compone gamescope (`gamescopectl screenshot`): app + menús emergentes, sin interfaz de Steam.
  --steam                    solo la interfaz de Steam (CDP, «Steam Big Picture Mode») con fondo transparente (PNG con alfa).
  --ventana ID|texto         una ventana de X por su id o parte del título/clase (`import -window`): lo que la app TIENE pintado aunque gamescope no lo muestre.
  --lista                    ventanas de X (id, clase, tamaño, STEAM_GAME) y estado del overlay; no guarda imagen.
Salida: ~/qam-capturas/capax-HHMMSS-<modo>[-etiqueta].png (la ruta se imprime). `--escala` reduce la imagen (por defecto 0.6: menos tokens al leerla; 1 = tamaño real).
PRIVACIDAD: la pantalla puede mostrar conversaciones, nombres o contraseñas de la app que esté delante. Las capturas se quedan en tu equipo: bórralas
si salen datos personales y no las envíes fuera sin mirarlas. No mueve el ratón ni toca la pantalla (solo lectura; el modo compuesto no abre nada)."""
import base64
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SALIDA = Path.home() / "qam-capturas"


# ───────────── lógica pura (con pruebas en tests/py/test_capax.py) ─────────────
_LINEA = re.compile(r'^\s*(0x[0-9a-f]+) (?:"([^"]*)"|\(has no name\)):\s*(?:\(((?:"[^"]*"\s*)*)\))?\s*(\d+)x(\d+)\+(-?\d+)\+(-?\d+)')


def parsear_arbol(texto: str) -> list[dict]:
    """Hijos directos de la raíz en la salida de `xwininfo -root -tree`: [{id, titulo, clases, w, h, x, y}]. Se saltan las líneas más profundas."""
    out = []
    for linea in (texto or "").splitlines():
        if not linea.startswith("     0x"):   # los hijos de la raíz van con 5 espacios; los nietos con más
            continue
        m = _LINEA.match(linea)
        if m:
            clases = re.findall(r'"([^"]*)"', m.group(3) or "")
            out.append({"id": m.group(1), "titulo": m.group(2) or "", "clases": clases, "w": int(m.group(4)), "h": int(m.group(5)), "x": int(m.group(6)), "y": int(m.group(7))})
    return out


def elegir_ventana(ventanas: list[dict], clave: str) -> dict | None:
    """Por id (0x… o decimal) o por texto en el título/clase (sin mayúsculas). Si hay varias, la más grande."""
    c = (clave or "").strip().lower()
    if not c:
        return None
    try:
        n = int(c, 0)
        for v in ventanas:
            if int(v["id"], 16) == n:
                return v
    except ValueError:
        pass
    hallas = [v for v in ventanas if c in v["titulo"].lower() or any(c in k.lower() for k in v["clases"])]
    return max(hallas, key=lambda v: v["w"] * v["h"]) if hallas else None


def nombre_salida(modo: str, hora: str, etiqueta: str = "") -> str:
    limpio = re.sub(r"[^a-zA-Z0-9_-]+", "-", etiqueta).strip("-")[:30]
    return f"capax-{hora}-{modo}" + (f"-{limpio}" if limpio else "") + ".png"


def parsear_recorte(txt: str) -> tuple[int, int, int, int] | None:
    m = re.fullmatch(r"\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*", txt or "")
    return tuple(int(v) for v in m.groups()) if m else None


def argv_componer(mg: list[str], base: str, capa: str | None, salida: str, tam_base: tuple[int, int], escala: float = 1.0, recorte: tuple | None = None) -> list[str]:
    """Orden de ImageMagick: la base; la capa de Steam encima (ajustada al tamaño de la base); recorte (x,y,w,h) y reducción."""
    cmd = [*mg, base]
    if capa:
        cmd += ["(", capa, "-resize", f"{tam_base[0]}x{tam_base[1]}!", ")", "-composite"]
    if recorte:
        cmd += ["-crop", "%dx%d+%d+%d" % (recorte[2], recorte[3], recorte[0], recorte[1]), "+repage"]
    if escala and escala != 1:
        cmd += ["-resize", f"{round(escala * 100)}%"]
    return cmd + [salida]


def overlay_activo(texto_xprop: str) -> bool:
    """`xprop -id <steam> STEAM_OVERLAY` → ¿está a 1?"""
    m = re.search(r"=\s*(\d+)", texto_xprop or "")
    return bool(m) and int(m.group(1)) == 1


# ───────────── E/S ─────────────
def _bp():
    spec = importlib.util.spec_from_file_location("bp_nav", AQUI / "bp_nav.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def _env() -> dict:
    env = dict(os.environ)
    env.setdefault("DISPLAY", ":0")
    env.setdefault("XDG_RUNTIME_DIR", f"/run/user/{os.getuid()}")   # gamescopectl lo necesita
    return env


def _run(cmd: list[str], timeout: float = 15) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, env=_env())


def ventanas_x() -> list[dict]:
    return parsear_arbol(_run(["xwininfo", "-root", "-tree"]).stdout)


def ventana_steam(vs: list[dict]) -> dict | None:
    return next((v for v in vs if v["titulo"] == "Steam Big Picture Mode"), None)


def overlay_ahora(vs: list[dict]) -> bool:
    s = ventana_steam(vs)
    return bool(s) and overlay_activo(_run(["xprop", "-id", s["id"], "STEAM_OVERLAY"]).stdout)


def capturar_gamescope(destino: Path, espera: float = 4.0) -> bool:
    """`gamescopectl screenshot`: una petición a la vez (si se piden varias seguidas solo se atiende la primera); se espera a que aparezca el archivo."""
    destino.unlink(missing_ok=True)
    r = _run(["gamescopectl", "screenshot", str(destino)])
    fin = time.time() + espera
    while time.time() < fin:
        if destino.exists() and destino.stat().st_size > 1000:
            time.sleep(0.15)   # que termine de escribirse
            return True
        time.sleep(0.1)
    sys.stderr.write(f"(gamescopectl no dejó imagen: {r.stderr.strip()[:100] or r.returncode})\n")
    return False


def capturar_steam(destino: Path) -> bool:
    """La interfaz de Steam por CDP con fondo transparente y al tamaño real de la pantalla (innerWidth × dpr)."""
    bp = _bp()
    ws = bp.conectar(bp._ws_class(), "Steam Big Picture Mode")
    if ws is None:
        sys.stderr.write("(no encuentro «Steam Big Picture Mode» por CDP)\n")
        return False
    try:
        dim = json.loads(bp.evaluar(ws, "JSON.stringify([innerWidth, innerHeight, devicePixelRatio])"))
        ws.call("Emulation.setDefaultBackgroundColorOverride", {"color": {"r": 0, "g": 0, "b": 0, "a": 0}})
        try:
            d = ws.call("Page.captureScreenshot", {"format": "png", "fromSurface": True, "clip": {"x": 0, "y": 0, "width": dim[0], "height": dim[1], "scale": dim[2]}}).get("data")
        finally:
            ws.call("Emulation.setDefaultBackgroundColorOverride", {})
    except OSError as e:
        sys.stderr.write(f"(sin imagen de Steam: {e})\n")
        return False
    if not d:
        return False
    destino.write_bytes(base64.b64decode(d))
    return True


def _magick() -> list[str]:
    return ["magick"] if shutil.which("magick") else ["convert"]


def _tam(png: Path) -> tuple[int, int]:
    out = _run([*_magick(), "identify", "-format", "%w %h", str(png)]).stdout.split()
    return int(out[0]), int(out[1])


def componer(base: Path, capa: Path | None, salida: Path, escala: float, recorte: tuple | None) -> None:
    cmd = argv_componer(_magick(), str(base), str(capa) if capa else None, str(salida), _tam(base) if capa else (0, 0), escala, recorte)
    r = _run(cmd, timeout=30)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:200])


def main(argv: list[str]) -> int:
    def opc(nombre: str, defecto: str | None = None) -> str | None:
        if nombre in argv:
            i = argv.index(nombre)
            return argv[i + 1] if i + 1 < len(argv) else defecto
        return defecto

    escala = float(opc("--escala", "0.6") or 0.6)
    if "--completo" in argv:
        escala = 1.0
    recorte = parsear_recorte(opc("--recorte", "") or "")
    etiqueta = opc("--nombre", "") or ""
    SALIDA.mkdir(exist_ok=True)
    hora = time.strftime("%H%M%S")
    vs = ventanas_x()
    if "--lista" in argv:
        for v in vs:
            if v["w"] > 1 and v["h"] > 1 and (v["w"] >= 100 or v["h"] >= 100):
                sg = _run(["xprop", "-id", v["id"], "STEAM_GAME"]).stdout.strip().split("=")[-1].strip()
                print(f"{v['id']:>10}  {v['w']}x{v['h']}+{v['x']}+{v['y']}  {v['titulo'][:34]!r:38} {','.join(v['clases'])[:30]:30} STEAM_GAME={sg if sg and 'not found' not in sg else '—'}")
        print("overlay de Steam:", "ARRIBA" if overlay_ahora(vs) else "abajo")
        return 0
    tmp = SALIDA / f".capax-{hora}"
    tmp.mkdir(exist_ok=True)
    try:
        if "--steam" in argv:
            modo, ok, base, capa = "steam", capturar_steam(tmp / "steam.png"), tmp / "steam.png", None
        elif "--gamescope" in argv:
            modo, ok, base, capa = "gamescope", capturar_gamescope(tmp / "gs.png"), tmp / "gs.png", None
        elif "--ventana" in argv:
            v = elegir_ventana(vs, opc("--ventana", "") or "")
            if not v:
                print("No encuentro esa ventana; mira --lista.")
                return 2
            r = _run(["import", "-window", v["id"], f"png:{tmp / 'v.png'}"], 20)
            modo, ok, base, capa = "ventana", r.returncode == 0 and (tmp / "v.png").exists(), tmp / "v.png", None
        else:
            modo = "compuesto"
            ok = capturar_gamescope(tmp / "gs.png")
            base, capa = tmp / "gs.png", None
            if ok and overlay_ahora(vs):
                capa = tmp / "steam.png" if capturar_steam(tmp / "steam.png") else None
                if capa is None:
                    print("(el overlay está arriba pero no se pudo pedir la interfaz de Steam: la imagen NO la incluye)")
            elif ok:
                print("(overlay abajo: lo que ves es solo la app; la interfaz de Steam no está a la vista)")
        if not ok:
            print("No se pudo capturar.")
            return 1
        salida = SALIDA / nombre_salida(modo, hora, etiqueta)
        componer(base, capa if capa and capa.exists() else None, salida, escala, recorte)
        print(salida)
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
