#!/usr/bin/env python3
"""Prueba de funcionamiento del teclado grande EN LA ALLY, por CDP (127.0.0.1:8080), sin tocar la pantalla ni usar el combo del mando.
Uso:  python3 scripts/bp_teclado.py [--captura] [--transicion] [--json]
--transicion graba la salida de gamescope (PipeWire) mientras abre y cierra el teclado. RIESGO REAL: tumbó gamescope el 25-nov; no corre sin QAM_PERMITIR_GRABAR_GAMESCOPE=1.
Abre el teclado con el gancho `window.__qamRailKb` (dev.120 o posterior), lo deja en «modo prueba» (`__qamRailKbDry`: NO escribe en la app, solo
refleja la pulsación en su vista previa) y comprueba: que aparece y cuánto tarda, que ocupa un tamaño razonable, que las teclas son tocables y caben
en pantalla, que las filas están alineadas, que el foco inicial cae en una tecla, que las pulsaciones llegan (letra, Mayús, Bloq, 123, Más, Ctrl),
que cerrar hace la animación de salida y deja todo cerrado (ruta y overlay). Con --captura guarda `gamescopectl screenshot` en ~/qam-capturas/.
Respeta el interruptor de parada ~/.qam-nav-stop de bp_nav.py. Sale con código 1 si algo falla. Mueve la interfaz de Steam: déjala quieta mientras corre."""
import importlib.util
import json
import os
import subprocess
import sys
import time
from pathlib import Path

AQUI = Path(__file__).resolve().parent


def _bp():
    spec = importlib.util.spec_from_file_location("bp_nav", AQUI / "bp_nav.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


# ---- lógica pura (con pruebas en tests/py/test_bp_teclado.py)
def alineada(filas: list[list[tuple[float, float]]], tol: float = 1.5) -> list[str]:
    """filas = por fila [(x_izq, x_der)…] de sus teclas. Devuelve los fallos: cada fila debe llenar el mismo ancho y cada corte de la fila de
    abajo caer en un corte de la fila de encima (los bordes de las teclas están en las mismas líneas)."""
    fallos = []
    if not filas:
        return ["no hay filas"]
    izq = [f[0][0] for f in filas if f]
    der = [f[-1][1] for f in filas if f]
    if max(izq) - min(izq) > tol:
        fallos.append(f"bordes izquierdos distintos: {min(izq):.1f}..{max(izq):.1f}")
    if max(der) - min(der) > tol:
        fallos.append(f"bordes derechos distintos: {min(der):.1f}..{max(der):.1f}")
    return fallos


def asentado(ant: dict | None, nue: dict | None) -> bool:
    """¿Terminó la animación de entrada? Opaco y con las teclas en el mismo sitio en dos medidas seguidas."""
    if not ant or not nue or nue["opacity"] <= 0.99:
        return False
    return ant["wrap"] == nue["wrap"] and ant["rows"] == nue["rows"]


def cortes_ok(arriba: list[tuple[float, float]], abajo: list[tuple[float, float]], tol: float = 1.5) -> list[str]:
    """Cada borde interior de las teclas de `abajo` debe coincidir con algún borde (izquierdo o derecho) de las de `arriba`."""
    lineas = sorted({x for a, b in arriba for x in (a, b)})
    malos = []
    for a, b in abajo:
        for x in (a, b):
            if all(abs(x - l) > tol for l in lineas):
                malos.append(f"corte en x={x:.1f} sin línea de arriba")
    return malos


def mov_ok(direccion: str, ant: dict | None, nue: dict | None, filas: int = 5) -> str | None:
    """¿Fue razonable el movimiento de la cruceta? ant/nue = {'row': fila (-1 = barra de arriba), 'cx': centro x, 'w': ancho de la tecla}.
    Abajo/Arriba cambian de fila (o se quedan si ya es el borde) y casi mantienen la columna; Izquierda/Derecha se quedan en la fila y van hacia su lado.
    Devuelve None si está bien o el motivo si no (el fallo que se vio en dev.120: Abajo iba a la tecla de la derecha)."""
    if not ant or not nue:
        return "sin foco antes o después"
    dr, dx = nue["row"] - ant["row"], nue["cx"] - ant["cx"]
    tol = (ant["w"] + nue["w"]) / 2 + 6
    if direccion in ("Down", "Up"):
        quiere = 1 if direccion == "Down" else -1
        borde = (direccion == "Down" and ant["row"] >= filas - 1) or (direccion == "Up" and ant["row"] <= -1)
        if borde and dr == 0 and abs(dx) < 1:
            return None
        if dr != quiere:
            return f"{direccion}: fila {ant['row']}→{nue['row']} (esperaba {ant['row'] + quiere})"
        if abs(dx) > tol:
            return f"{direccion}: la columna saltó {dx:.0f}px (máx. {tol:.0f})"
        return None
    quiere = 1 if direccion == "Right" else -1
    if dr != 0:
        return f"{direccion}: cambió de fila {ant['row']}→{nue['row']}"
    if abs(dx) < 1:
        return f"{direccion}: no se movió"
    if dx * quiere < 0:
        return f"{direccion}: fue hacia el otro lado ({dx:.0f}px)"
    return None


def nodo_gamescope(pw_dump_json: str) -> int | None:
    """Id del nodo PipeWire «gamescope» (Video/Source) en la salida de `pw-dump`: su flujo es lo que gamescope compone de verdad, con el overlay de Steam."""
    try:
        for o in json.loads(pw_dump_json):
            p = (o.get("info") or {}).get("props") or {}
            if p.get("media.class") == "Video/Source" and "gamescope" in (p.get("node.name", "") + p.get("node.description", "")).lower():
                return int(o["id"])
    except (ValueError, TypeError, KeyError):
        pass
    return None


def parsear_rmse(salida: str) -> float | None:
    """`compare -metric RMSE a b null:` escribe «1234 (0.0188)»: devuelve el valor normalizado (0–1)."""
    import re
    m = re.search(r"\(([0-9.eE+-]+)\)", salida or "")
    return float(m.group(1)) if m else None


def fotogramas_malos(difs: list[float], umbral: float = 0.02) -> list[int]:
    """Índices de los fotogramas cuya zona de la app difiere de la de antes de abrir más del umbral. Calibrado en la Ally el 25-nov: con todo bien la zona de la app
    queda en ~0,00x (parpadeo del cursor del navegador); con la pantalla de inicio de Steam encima subía de 0,004 a 0,067 en ~30 fotogramas (a 20 fps)."""
    return [i for i, d in enumerate(difs) if d is not None and d > umbral]


def veredicto(res: list[tuple[str, bool, str]]) -> int:
    for nombre, ok, det in res:
        print(("OK    " if ok else "FALLA ") + nombre + (f" — {det}" if det else ""))
    malos = [n for n, ok, _ in res if not ok]
    print(f"\n{len(res) - len(malos)}/{len(res)} bien" + (f"; fallan: {', '.join(malos)}" if malos else ""))
    return 1 if malos else 0


JS_MEDIR = r"""(()=>{
const w=document.querySelector('.qk-wrap'); if(!w) return null;
const R=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]};
// Teclas sin el agrandamiento del foco (scale 1.06): mismo centro, tamaño de maquetación. Si no, la tecla enfocada sale «desalineada»
const K=e=>{const [a,b,c,d]=R(e),x=(a+c)/2,y=(b+d)/2,W=e.offsetWidth/2,H=e.offsetHeight/2;return [x-W,y-H,x+W,y+H]};
const rows=[...w.querySelectorAll('.qk-row')].map(r=>[...r.querySelectorAll('.qk')].map(k=>({id:k.dataset.qk,r:K(k)})));
const wr=R(w), cs=getComputedStyle(w);
const act=document.activeElement;
return {vw:innerWidth,vh:innerHeight,dpr:devicePixelRatio,wrap:wr,opacity:+cs.opacity,anim:cs.animationName,out:w.classList.contains('qk-out'),
 rows,foco:act&&act.dataset?act.dataset.qk||null:null,preview:(w.querySelector('.qk-txt')||{}).textContent||''}})()"""

JS_FOCO = r"""(()=>{const a=document.querySelector('.gpfocus'); if(!a||!a.dataset||!a.dataset.qk) return null;
const r=a.getBoundingClientRect(); const row=a.closest('.qk-row'); const rows=[...document.querySelectorAll('.qk-row')];
return {id:a.dataset.qk,row:row?rows.indexOf(row):-1,cx:(r.left+r.right)/2,w:r.width}})()"""
JS_PONER_FOCO = "(id=>{const k=document.querySelector('.qk[data-qk=\"'+id+'\"]'); if(!k) return false; k.focus(); return true})(%s)"
JS_ABAJO = r"""(()=>{const w=document.querySelector('.qk-wrap'); if(!w) return null; const vw=innerWidth, vh=innerHeight;
const top=document.elementFromPoint(vw/2,vh-3); const r=w.getBoundingClientRect();
return {bottom:r.bottom,vh:vh,encima:!!(top&&top.closest&&top.closest('.qk-wrap')),leyenda:/CERRAR TECLADO/i.test(document.body.innerText||'')&&[...document.querySelectorAll('*')].some(e=>/CERRAR TECLADO/i.test(e.textContent||'')&&e.children.length===0&&e.getBoundingClientRect().height>0&&getComputedStyle(e).display!=='none')}})()"""

JS_CLICK = "(id=>{const k=document.querySelector('.qk[data-qk=\"'+id+'\"]'); if(!k) return false; k.click(); return true})(%s)"


def transicion(bp, hk, WS) -> list[tuple[str, bool, str]]:
    """Graba la salida de gamescope (PipeWire) mientras se abre y se cierra el teclado y mide si la app se ve todo el rato por encima del teclado.
    PELIGRO (25-nov): grabar la salida de gamescope por PipeWire TUMBÓ gamescope (SIGSEGV en radv_handle_image_transition, tras «pipewire: out of buffers») y
    reinició la sesión de Game Mode, cerrando la app de delante. Por eso solo corre con QAM_PERMITIR_GRABAR_GAMESCOPE=1 y con permiso expreso de Carlos."""
    import os
    if os.environ.get("QAM_PERMITIR_GRABAR_GAMESCOPE") != "1":
        return [("transición: grabar y comparar", False, "NO EJECUTADO: grabar gamescope por PipeWire ya lo tumbó una vez (docs/capa-x.md); pide permiso y usa QAM_PERMITIR_GRABAR_GAMESCOPE=1")]
    import shutil
    import tempfile
    res: list[tuple[str, bool, str]] = []
    if not (shutil.which("gst-launch-1.0") and shutil.which("pw-dump") and (shutil.which("magick") or shutil.which("compare"))):
        return [("transición: grabar y comparar", False, "faltan gst-launch-1.0, pw-dump o ImageMagick")]
    env = {**os.environ, "XDG_RUNTIME_DIR": os.environ.get("XDG_RUNTIME_DIR", f"/run/user/{os.getuid()}"), "DISPLAY": os.environ.get("DISPLAY", ":0")}
    nodo = nodo_gamescope(subprocess.run(["pw-dump"], capture_output=True, text=True, timeout=10, env=env).stdout)
    if nodo is None:
        return [("transición: grabar y comparar", False, "no hay nodo PipeWire de gamescope")]
    d = Path(tempfile.mkdtemp(prefix="kbtrans-"))
    g = subprocess.Popen(["timeout", "9", "gst-launch-1.0", "-q", "-e", "pipewiresrc", f"path={nodo}", "do-timestamp=true", "!", "videoconvert", "!", "videorate", "!",
                          "video/x-raw,framerate=20/1", "!", "videoscale", "!", "video/x-raw,width=320,height=180", "!", "pngenc", "!", "multifilesink", f"location={d}/t%04d.png"],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env)
    try:
        time.sleep(2.0)
        antes = sorted(d.glob("t*.png"))
        hk("window.__qamRailKb.open()")
        time.sleep(2.2)
        hk("window.__qamRailKb.close()")
        time.sleep(1.8)
    finally:
        g.wait(timeout=15)
    fr = sorted(d.glob("t*.png"))
    if len(antes) < 3 or len(fr) < len(antes) + 5:
        return [("transición: grabar y comparar", False, f"pocos fotogramas ({len(fr)}; gamescope solo emite si la pantalla cambia)")]
    base = antes[-1]
    mg = ["magick", "compare"] if shutil.which("magick") else ["compare"]
    difs: list[float | None] = []
    for f in fr[len(antes):]:
        r = subprocess.run([*mg, "-metric", "RMSE", "-crop", "100%x40%+0+0", "+repage", str(base), str(f), "null:"], capture_output=True, text=True, timeout=10)
        difs.append(parsear_rmse(r.stderr or r.stdout))
    malos = fotogramas_malos([x for x in difs if x is not None])
    mx = max((x for x in difs if x is not None), default=0.0)
    res.append(("transición: la app se ve siempre por encima del teclado (sin la pantalla de inicio de Steam)", not malos, f"{len(difs)} fotogramas, diferencia máx. {mx:.3f} (umbral 0,02; con la pantalla de inicio de Steam encima llegaba a 0,067); malos: {malos[:6]}"))
    print("fotogramas guardados en", d)
    return res


def main() -> int:
    args = sys.argv[1:]
    bp = _bp()
    rec = bp.parada_activa()
    if rec:
        print("PARADO:", bp.mensaje_parada(rec, bp.PARADA))
        return 2
    WS = bp._ws_class()
    ws = bp.conectar(WS, "Steam Big Picture Mode")
    if ws is None:
        print("No encuentro la página «Steam Big Picture Mode» por CDP (¿Steam en Game Mode?).")
        return 2
    ev = lambda js: bp.evaluar(ws, js)   # noqa: E731
    # El código del plugin corre en SharedJSContext (ahí vive el gancho y la marca de «modo prueba»); el teclado se DIBUJA en «Steam Big Picture Mode».
    hook = bp.conectar(WS, "SharedJSContext")
    if hook is None:
        print("No encuentro la página SharedJSContext por CDP.")
        return 2
    hk = lambda js: bp.evaluar(hook, js)   # noqa: E731
    res: list[tuple[str, bool, str]] = []
    add = lambda n, ok, d="": res.append((n, bool(ok), d))   # noqa: E731

    if not hk("typeof window.__qamRailKb==='object'"):
        print("No está el gancho window.__qamRailKb: instala dev.120 o posterior y reinicia el cargador (el plugin lo pone al cargar).")
        return 2
    if hk("window.__qamRailKb.isOpen()"):
        hk("window.__qamRailKb.close()")
        time.sleep(0.6)
    hk("window.__qamRailKbDry=true")
    try:
        t0 = time.monotonic()
        ok_open = hk("window.__qamRailKb.open()")
        add("abrir devuelve true", ok_open is True, str(ok_open))
        m = None
        for _ in range(60):
            m = ev(JS_MEDIR)
            if m:
                break
            time.sleep(0.05)
        ms = round((time.monotonic() - t0) * 1000)
        add("aparece el teclado", bool(m), f"{ms} ms hasta verlo en el DOM")
        if not m:
            return veredicto(res)
        add("aparece en menos de 700 ms", ms < 700, f"{ms} ms")
        # La entrada espera al fundido de Steam antes de animarse (dev.123): se mide cuando está opaco y ya no se mueve
        ant = None
        for _ in range(30):
            time.sleep(0.1)
            m = ev(JS_MEDIR)
            if asentado(ant, m):
                break
            ant = m
        vw, vh = m["vw"], m["vh"]
        wl, wt, wr, wb = m["wrap"]
        alto = (wb - wt) / vh
        add("la animación de entrada terminó (opaco)", m["opacity"] > 0.99, f"opacidad {m['opacity']}")
        add("ocupa menos del 58 % del alto", alto < 0.58, f"{alto * 100:.0f} % ({round(wb - wt)} de {vh} px CSS)")
        add("el ancho cubre la pantalla", wl <= 1 and wr >= vw - 1, f"{wl:.0f}..{wr:.0f} de {vw}")
        teclas = [k for f in m["rows"] for k in f]
        chicas = [k["id"] for k in teclas if (k["r"][3] - k["r"][1]) < 34 or (k["r"][2] - k["r"][0]) < 40]
        add("todas las teclas son tocables (≥ 34×40 px CSS)", not chicas, ", ".join(chicas[:6]))
        fuera = [k["id"] for k in teclas if k["r"][0] < -1 or k["r"][2] > vw + 1 or k["r"][3] > vh + 1 or k["r"][1] < -1]
        add("ninguna tecla se sale de la pantalla", not fuera, ", ".join(fuera[:6]))
        filas = [[(k["r"][0], k["r"][2]) for k in f] for f in m["rows"]]
        add("5 filas de teclas", len(filas) == 5, str(len(filas)))
        add("bordes izquierdo y derecho alineados en todas las filas", not alineada(filas), "; ".join(alineada(filas)))
        add("la fila de abajo cae en las líneas de las letras", not cortes_ok(filas[3], filas[4]), "; ".join(cortes_ok(filas[3], filas[4])[:3]))
        add("dígitos, letras y la fila de la ñ comparten cortes", not cortes_ok(filas[1], filas[0]) and not cortes_ok(filas[1], filas[2]))
        add("el foco inicial cae en una tecla", bool(m["foco"]), str(m["foco"]))
        reloj = ev(r"""(()=>{const l=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&/^\d{1,2}:\d{2}\s?[AP]M$/i.test((e.textContent||'').trim()));return l.length?l.every(e=>getComputedStyle(e).visibility==='hidden'):'no hay reloj'})()""")
        add("la barra del reloj de Steam no tapa la de la app (oculta)", reloj in (True, "no hay reloj"), str(reloj))
        ab = ev(JS_ABAJO) or {}
        add("el teclado llega hasta el borde de abajo (sin margen)", ab.get("bottom", 0) >= ab.get("vh", 1) - 1.5, f"termina en {ab.get('bottom')} de {ab.get('vh')}")
        add("la leyenda de Steam no tapa el teclado (oculta) y la del teclado sí está", ab.get("encima") is True and ab.get("leyenda") is False, str(ab))

        # ---- cruceta: cada movimiento debe ir donde toca (Abajo = fila de abajo en la misma columna…)
        bp.foco_emulado(ws, True)
        ev(JS_PONER_FOCO % '"c:g"'); time.sleep(0.3)
        malos = []
        pasos = ["Down", "Down", "Up", "Up", "Up", "Right", "Right", "Left", "Down", "Down", "Down", "Down", "Up", "Left", "Left", "Down", "Up"]
        for d in pasos:
            ant = ev(JS_FOCO)
            bp.pulsar(ws, d, "keydown")
            time.sleep(0.3)
            nue = ev(JS_FOCO)
            motivo = mov_ok(d, ant, nue)
            if motivo:
                malos.append(f"{(ant or {}).get('id')}→{(nue or {}).get('id')} {motivo}")
        add("la cruceta mueve el foco donde toca (17 movimientos)", not malos, "; ".join(malos[:4]))
        ev(JS_PONER_FOCO % '"c:g"'); time.sleep(0.2)
        if "--captura" in args:
            d = Path.home() / "qam-capturas"
            d.mkdir(exist_ok=True)
            out = d / f"teclado-{time.strftime('%H%M%S')}.png"
            subprocess.run(["gamescopectl", "screenshot", str(out)], env={"DISPLAY": ":0", "PATH": "/usr/bin:/bin", "XDG_RUNTIME_DIR": os.environ.get("XDG_RUNTIME_DIR", f"/run/user/{os.getuid()}")}, timeout=10, check=False)
            print("captura:", out)

        # ---- pulsaciones (modo prueba: nada llega a la app)
        def vista() -> str:
            return (ev(JS_MEDIR) or {}).get("preview", "")

        ev(JS_CLICK % '"c:q"'); time.sleep(0.15)
        add("una letra llega a la vista previa", "q" in vista(), vista())
        ev(JS_CLICK % '"shift"'); time.sleep(0.15)
        add("Mayús cambia las letras a mayúscula", ev("document.querySelector('.qk[data-qk=\"c:q\"]').textContent") == "Q")
        ev(JS_CLICK % '"c:a"'); time.sleep(0.15)
        add("tras la mayúscula vuelve a minúscula", ev("document.querySelector('.qk[data-qk=\"c:q\"]').textContent") == "q" and vista().endswith("A"), vista())
        ev(JS_CLICK % '"shift"'); ev(JS_CLICK % '"shift"'); time.sleep(0.15)
        add("dos toques en Mayús = Bloq (⇪)", "⇪" in (ev("document.querySelector('.qk[data-qk=\"shift\"]').textContent") or ""))
        ev(JS_CLICK % '"shift"'); time.sleep(0.1)
        ev(JS_CLICK % '"sym"'); time.sleep(0.25)
        add("123 enseña los símbolos con el mismo alto", bool(ev("!!document.querySelector('.qk[data-qk=\"c:@\"]')")) and len((ev(JS_MEDIR) or {}).get("rows", [])) == 5)
        m2 = ev(JS_MEDIR)
        add("el alto del teclado no cambia entre páginas", abs((m2["wrap"][3] - m2["wrap"][1]) - (wb - wt)) < 2, f"{(m2['wrap'][3] - m2['wrap'][1]):.0f} vs {(wb - wt):.0f}")
        ev(JS_CLICK % '"abc"'); time.sleep(0.2)
        ev(JS_CLICK % '"more"'); time.sleep(0.25)
        m3 = ev(JS_MEDIR)
        add("«Más» tiene 5 filas y el mismo alto", len(m3["rows"]) == 5 and abs((m3["wrap"][3] - m3["wrap"][1]) - (wb - wt)) < 2)
        ev(JS_CLICK % '"ctrl"'); time.sleep(0.15)
        add("Ctrl se enciende", "qk-on" in (ev("document.querySelector('.qk[data-qk=\"ctrl\"]').className") or ""))
        ev(JS_CLICK % '"abc"'); time.sleep(0.2)

        # ---- cerrar con animación
        t1 = time.monotonic()
        hk("window.__qamRailKb.close()")
        visto_out = False
        gone_ms = None
        for _ in range(60):
            time.sleep(0.02)
            s = ev("(()=>{const w=document.querySelector('.qk-wrap');return w?w.classList.contains('qk-out'):'gone'})()")
            if s is True:
                visto_out = True
            if s == "gone":
                gone_ms = round((time.monotonic() - t1) * 1000)
                break
        add("al cerrar se ve la animación de salida", visto_out)
        add("tras la salida el teclado desaparece y no queda abierto", gone_ms is not None and hk("window.__qamRailKb.isOpen()") is False, f"{gone_ms} ms")
        add("cerrar tarda menos de 600 ms", gone_ms is not None and gone_ms < 600, f"{gone_ms} ms")
        ov = subprocess.run(["bash", "-c", "export DISPLAY=:0; W=$(xwininfo -root -tree | grep -m1 'Steam Big Picture Mode' | awk '{print $1}'); xprop -id $W STEAM_OVERLAY"],
                            capture_output=True, text=True, timeout=10).stdout.strip()
        add("el overlay quedó en 0 al cerrar", ov.endswith("= 0") or "not found" in ov, ov)
    finally:
        hk("window.__qamRailKbDry=false")
        if hk("window.__qamRailKb.isOpen()"):
            hk("window.__qamRailKb.close()")
    if "--transicion" in args:
        for n, ok, d in transicion(bp, hk, WS):
            add(n, ok, d)
    if "--json" in args:
        print(json.dumps([{"n": n, "ok": ok, "d": d} for n, ok, d in res], ensure_ascii=False))
    return veredicto(res)


if __name__ == "__main__":
    sys.exit(main())
