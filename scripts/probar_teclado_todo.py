#!/usr/bin/env python3
"""Prueba EN LA ALLY de todas las funciones del teclado grande, de punta a punta: abre el teclado real, pulsa sus teclas por CDP y una página
abierta en la app dice qué le llegó, en varios contextos (campo, cuadro de texto, sin campo).

    [QAM_APP=org.mozilla.firefox] python3 scripts/probar_teclado_todo.py     (la app delante, panel y teclado cerrados)

Escribe solo texto de prueba. Usa el portapapeles (Copiar/Cortar/Pegar): lo que hubiera en él se pierde. Respeta ~/.qam-nav-stop.
«Cerrar pest.» solo se pulsa si antes «Pestaña +» abrió una pestaña nueva, para no cerrar una del usuario.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import threading
import time
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bp_teclado  # noqa: E402
import probar_teclado_app as t  # noqa: E402
import probar_toque_nativo as nat  # noqa: E402
import qam_pad as q  # noqa: E402

nat.PAGE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>QAM-prueba-teclas</title>
<body style="font:20px sans-serif;margin:20px">
<form onsubmit="S.submit++;return false"><input id=inp style="width:90%;font-size:26px"><button id=next type=button>siguiente</button></form>
<textarea id=ta style="width:90%;height:90px;font-size:22px"></textarea>
<div id=fill></div>
<script>
fill.innerHTML='<p>relleno para desplazar</p>'.repeat(200);
const S={n:-1,keys:[],submit:0,hidden:0};
const el=()=>document.getElementById(S.ctx);
addEventListener('keydown',e=>S.keys.push((e.ctrlKey?'C-':'')+e.key),true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)S.hidden++;post()});
function post(){const a=document.activeElement,f=el();fetch('/ev',{method:'POST',body:JSON.stringify(Object.assign({},S,{start:0,
 value:f&&'value' in f?f.value:'',sel:f&&'value' in f?[f.selectionStart,f.selectionEnd]:null,active:a?a.id||a.tagName:'',
 y:Math.round(scrollY),vw:innerWidth,vh:innerHeight,dpr:devicePixelRatio,focus:document.hasFocus(),vis:!document.hidden}))}).catch(()=>{})}
setInterval(async()=>{try{const c=await (await fetch('/ev',{method:'POST',body:JSON.stringify({})})).json();const m=JSON.parse(c.msg);
 if(m.n!==S.n){S.n=m.n;S.ctx=m.ctx;S.keys=[];S.submit=0;S.hidden=0;const f=el();if(document.activeElement)document.activeElement.blur();
  scrollTo({top:m.y,behavior:'instant'});if(f){f.value=m.value;f.focus({preventScroll:true});const p=m.caret<0?f.value.length:m.caret;f.setSelectionRange(p,p)}}
 post()}catch(e){}},150);
</script>"""

JS_IDS = "[...document.querySelectorAll('.qk-row .qk')].map(k=>[k.dataset.qk,k.textContent])"
cmd = {"n": 0}
# se compara el atributo en vez de usar un selector: teclas como «\» o «"» rompen el selector CSS
JS_TAP = "(id=>{const k=[...document.querySelectorAll('.qk')].find(e=>e.dataset.qk===id); if(!k) return false; k.click(); return true})(%s)"


class H(nat.H):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if body:
            nat.state.update(body)
        self._out(json.dumps({"msg": json.dumps(cmd)}), "application/json")


def main() -> int:
    bp = bp_teclado._bp()
    rec = bp.parada_activa()
    if rec:
        print("PARADO:", bp.mensaje_parada(rec, bp.PARADA))
        return 2
    WS = bp._ws_class()
    ui, hook = bp.conectar(WS, "Steam Big Picture Mode"), bp.conectar(WS, "SharedJSContext")
    if ui is None or hook is None:
        print("No encuentro Steam por CDP.")
        return 2
    ev = lambda js: bp.evaluar(ui, js)      # noqa: E731
    hk = lambda js: bp.evaluar(hook, js)    # noqa: E731

    end = time.time() + 480
    print("esperando a que la app esté delante, con el panel y el teclado cerrados…", flush=True)
    while not t.app_in_front():
        if time.time() > end:
            print("La app no llegó a estar delante.")
            return 2
        time.sleep(1)
    time.sleep(2)
    print("empieza; no toques nada durante unos 3 minutos", flush=True)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    cmd.update(n=1, ctx="inp", value="", caret=-1, y=0)
    subprocess.Popen(["flatpak", "run", t.APP, f"http://127.0.0.1:{srv.server_port}/"], env={**os.environ, "DISPLAY": t.DISPLAY},
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    while "value" not in nat.state and time.time() < end:
        time.sleep(0.2)
    if "value" not in nat.state:
        print("La app no cargó la página.")
        return 2
    time.sleep(2)
    res: list = []
    st = lambda k, d=None: nat.state.get(k, d)   # noqa: E731

    def add(ctx: str, name: str, ok: bool, det: str = "") -> None:
        res.append((ctx, name, ok, det))
        print(f"{'BIEN ' if ok else 'FALLA'} [{ctx}] {name}" + ("" if ok else f" — {det}"), flush=True)

    def kb_open() -> bool:
        if not hk("window.__qamRailKb.isOpen()"):
            hk("window.__qamRailKb.open()")
        for _ in range(50):
            time.sleep(0.1)
            m = ev(bp_teclado.JS_MEDIR)
            if m and m["opacity"] > 0.99:
                time.sleep(0.4)
                return True
        return False

    def tap(*ids: str, pause: float = 0.15) -> None:
        for i in ids:
            if not ev(JS_TAP % json.dumps(i)):
                raise RuntimeError(f"no está la tecla {i}")
            time.sleep(pause)

    def page(name: str) -> None:
        """Cambia a la página letters / sym / more del teclado."""
        if not ev("!!document.querySelector('.qk[data-qk=\"sym\"]')"):
            tap("abc", pause=0.3)
        if name != "letters":
            tap(name, pause=0.35)

    def case(ctx: str, value: str = "", caret: int = -1, y: int = 0) -> None:
        cmd.update(n=cmd["n"] + 1, ctx=ctx, value=value, caret=caret, y=y)
        for _ in range(30):
            time.sleep(0.1)
            if st("n") == cmd["n"]:
                break
        time.sleep(0.2)

    def wait(cond, secs: float = 2.0) -> bool:
        stop = time.time() + secs
        while time.time() < stop:
            if cond():
                return True
            time.sleep(0.1)
        return cond()

    def text_check(ctx: str, name: str, want: str) -> None:
        wait(lambda: st("value") == want, 3)
        add(ctx, name, st("value") == want, f"esperaba {want!r}, quedó {st('value')!r}")

    # Un toque en la página antes de abrir el teclado: Firefox deja el foco en su barra al abrir la pestaña y las teclas no llegaban a la página
    x = q.XOut(t.DISPLAY, None)
    x.move_abs(960, 800)
    x.flush()
    time.sleep(0.2)
    x.button(1, True)
    x.flush()
    time.sleep(0.07)
    x.button(1, False)
    x.flush()
    x.close()
    time.sleep(1)
    if not st("focus"):
        print("La página no tiene el foco ni tras tocarla: no sigo, los resultados no valdrían.")
        return 2

    try:
        if not kb_open():
            print("El teclado no se abrió.")
            return 1
        # ---- escribir, en campo y en cuadro de texto
        for ctx in ("inp", "ta"):
            for pg, title in (("letters", "todas las letras"), ("sym", "todos los símbolos")):
                case(ctx)
                page(pg)
                keys = [(i, c) for i, c in ev(JS_IDS) if i.startswith("c:")]
                tap(*[i for i, _ in keys], pause=0.09)
                text_check(ctx, f"{title} ({len(keys)})", "".join(c for _, c in keys))
            case(ctx)
            page("letters")
            tap("shift", "c:a", "c:a", "shift", "shift", "c:b", "c:b", "shift", "space", "comma", "dot")
            text_check(ctx, "Mayús, Bloq, espacio, coma y punto", "AaBB ,.")
            case(ctx, "hola")
            tap("bksp")
            text_check(ctx, "borrar", "hol")

        # ---- Intro
        case("inp", "buscar")
        page("letters")
        tap("enter", pause=0.2)
        add("inp", "Intro envía el formulario", wait(lambda: st("submit") == 1), f"envíos={st('submit')}")
        add("inp", "Intro cierra el teclado", wait(lambda: hk("window.__qamRailKb.isOpen()") is False), "sigue abierto")
        time.sleep(0.8)
        kb_open()
        case("ta", "uno")
        page("letters")
        tap("enter", pause=0.2)
        text_check("ta", "Intro hace salto de línea", "uno\n")
        time.sleep(0.8)
        kb_open()

        # ---- página «Más»: edición dentro de un campo
        for ctx in ("inp", "ta"):
            case(ctx, "abc", caret=3)
            page("more")
            tap("left")
            add(ctx, "← mueve el cursor", wait(lambda: st("sel") == [2, 2]), str(st("sel")))
            tap("right")
            add(ctx, "→ mueve el cursor", wait(lambda: st("sel") == [3, 3]), str(st("sel")))
            tap("home")
            add(ctx, "Inicio va al principio", wait(lambda: st("sel") == [0, 0]), str(st("sel")))
            tap("end")
            add(ctx, "Fin va al final", wait(lambda: st("sel") == [3, 3]), str(st("sel")))
            tap("home", "del")
            text_check(ctx, "Supr borra a la derecha", "bc")
            case(ctx, "texto")
            tap("all")
            add(ctx, "Todo selecciona", wait(lambda: st("sel") == [0, 5]), str(st("sel")))
            tap("copy", "end", "paste")
            text_check(ctx, "Copiar y Pegar", "textotexto")
            tap("all", "cut")
            text_check(ctx, "Cortar", "")
            tap("paste")
            text_check(ctx, "Pegar lo cortado", "textotexto")
            tap("undo")
            text_check(ctx, "Deshacer", "")
            case(ctx, "x")
            tap("esc")
            add(ctx, "Esc llega", wait(lambda: "Escape" in st("keys", [])), str(st("keys")))
        case("ta", "linea1\nlinea2", caret=10)
        tap("up")
        add("ta", "↑ sube de línea", wait(lambda: (st("sel") or [99])[0] < 7), str(st("sel")))
        tap("down")
        add("ta", "↓ baja de línea", wait(lambda: (st("sel") or [0])[0] >= 7), str(st("sel")))
        case("inp", "")
        tap("tab")
        add("inp", "Tab pasa al siguiente control", wait(lambda: st("active") == "next"), str(st("active")))

        # ---- sin campo: las teclas mueven la página
        def moved(name: str, key: str, start: int, cond) -> None:
            case("none", y=start)
            tap(key, pause=0.2)
            ok = wait(lambda: cond(st("y", start)), 3)
            add("sin campo", name, ok, f"scroll {start} → {st('y')} (teclas vistas {st('keys')})")

        moved("Av Pág baja la página", "pgdn", 1000, lambda y: y > 1050)
        moved("Re Pág sube la página", "pgup", 2000, lambda y: y < 1950)
        moved("↓ desplaza", "down", 1000, lambda y: y > 1000)
        moved("↑ desplaza", "up", 1000, lambda y: y < 1000)
        moved("Fin va al final", "end", 1000, lambda y: y > 3000)
        moved("Inicio va al principio", "home", 2000, lambda y: y < 20)

        # ---- navegador
        case("none")
        base = (st("dpr"), st("vw"))
        tap("zoomin", pause=0.5)
        add("navegador", "Zoom +", wait(lambda: st("vw") < base[1]), f"ancho {base[1]} → {st('vw')}")
        tap("zoom0", pause=0.5)
        add("navegador", "Zoom 100 %", wait(lambda: st("vw") == base[1]) or (st("dpr"), st("vw")) != base, f"ancho {st('vw')}")
        hundred = st("vw")
        tap("zoomout", pause=0.5)
        add("navegador", "Zoom −", wait(lambda: st("vw") > hundred), f"ancho {hundred} → {st('vw')}")
        tap("zoom0", pause=0.5)
        h0 = (st("vw"), st("vh"))
        tap("f11", pause=1.5)
        h1 = (st("vw"), st("vh"))
        add("navegador", "Pantalla completa (F11) cambia", h1 != h0, f"{h0} → {h1}")
        tap("f11", pause=1.5)
        add("navegador", "Pantalla completa (F11) vuelve", (st("vw"), st("vh")) == h0, f"{h1} → {(st('vw'), st('vh'))}")
        case("none")
        tap("newtab", pause=1.2)
        opened = st("hidden", 0) > 0 or st("vis") is False
        add("navegador", "Pestaña +", opened, "la página de prueba siguió delante")
        if opened:
            tap("closetab", pause=1.2)
            add("navegador", "Cerrar pest.", wait(lambda: st("vis") is True), "no volvió la página de prueba")
        else:
            add("navegador", "Cerrar pest.", False, "NO PROBADO: no se abrió la pestaña")
        case("inp", "")
        tap("url", pause=0.8)
        add("navegador", "Dirección (Ctrl+L) saca el foco de la página", wait(lambda: st("focus") is False), f"foco en la página={st('focus')}")
        tap("esc", "esc", pause=0.4)

        # ---- botones del propio teclado
        kb_open()
        top = lambda: ev("document.querySelector('.qk-wrap').classList.contains('qk-top')")   # noqa: E731
        before = top()
        tap("move", pause=0.6)
        add("teclado", "Subir/Bajar cambia de sitio", top() != before, "no cambió")
        tap("move", pause=0.6)
        add("teclado", "Subir/Bajar vuelve", top() == before, "no volvió")
        tap("close", pause=0.2)
        add("teclado", "Cerrar", wait(lambda: hk("window.__qamRailKb.isOpen()") is False), "sigue abierto")
    except Exception as e:  # noqa: BLE001
        add("prueba", "interrumpida", False, repr(e))
    finally:
        if hk("window.__qamRailKb.isOpen()"):
            hk("window.__qamRailKb.close()")
        srv.shutdown()
    bad = [r for r in res if not r[2]]
    print(f"\n{len(res) - len(bad)}/{len(res)} bien en {t.APP}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
