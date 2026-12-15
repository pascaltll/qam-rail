#!/usr/bin/env python3
"""Prueba de suspender y despertar con el benchmark como juego: ¿vuelve todo como estaba?

  suspender.py [--casos cerrado,abierto,escondido] [--sin-dormir]

Duerme la consola con la orden de Steam una vez por caso; la despierta una persona con el botón de encendido (programar el
despertar necesita root). Por SSH la sesión aguanta y sigue al despertar. Resultado en ~/qam-tirones/suspender-*/."""
import argparse, json, os, subprocess, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
CASOS = ("cerrado", "abierto", "escondido")


def dormido():
    """Segundos que el equipo lleva suspendido desde el arranque."""
    return time.clock_gettime(time.CLOCK_BOOTTIME) - time.clock_gettime(time.CLOCK_MONOTONIC)


def diferencias(antes, despues):
    """Puro: qué cambió entre antes de dormir y después (los FPS solo cuentan si caen más de un 10 %)."""
    out = [f"{k}: {antes[k]} → {despues.get(k)}" for k in antes if k != "fps" and antes[k] != despues.get(k)]
    a, b = antes.get("fps"), despues.get("fps")
    if a and (b is None or b < a * 0.9):
        out.append(f"fps: {a} → {b}")
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--casos", default=",".join(CASOS))
    ap.add_argument("--sin-dormir", action="store_true", help="ensayo: hace todo menos suspender")
    a = ap.parse_args()
    casos = [c for c in a.casos.split(",") if c in CASOS]
    from matriz import PL1, cerrar, lanzar
    from tirones import CERRAR_PANEL, DOC, Pagina, _leer
    pag = Pagina()
    out = os.path.expanduser(f"~/qam-tirones/suspender-{time.strftime('%Y%m%d-%H%M%S')}")
    os.makedirs(out)
    res = {"cuando": time.strftime("%F %T"), "sin_dormir": a.sin_dormir, "casos": []}

    def guardar():
        with open(f"{out}/resultado.json", "w") as f:
            json.dump(res, f, ensure_ascii=False, indent=1)

    COMP = "SteamUIStore.WindowStore.GamepadUIMainWindowInstance.CompositionStateStore"
    PRE = f'const ts=()=>DFL.getGamepadNavigationTrees(),main=()=>ts().find(x=>String(x.id??x.m_ID)==="GamepadUI_Full_Root"),d={DOC},c={COMP};'
    ESTADO = ("(()=>{%sconst t=main().m_context.m_LastActiveNavTree;return JSON.stringify({panel:!!d.querySelector('[data-qrail-root]'),"
              "mando_en:String(t?.id??t?.m_ID).replace(/_\\d+$/,''),peticiones:[...c.m_mapCompositionStateRequests].map(x=>x[1]).join(''),plugin:typeof window.__qamRail})})()") % PRE
    # el mismo truco de docs/panel-montado.md
    ESCONDER = ("(()=>{%sconst r=d.querySelector('[data-qrail-root]');const pt=ts().find(t=>t!==main()&&t.m_Root?.m_element?.contains(r));"
                "window.__sp={pt,host:r.closest('.ModalOverlayContent').parentElement};window.__sp.host.style.visibility='hidden';pt.SetIsEnabled(false);pt.Deactivate();"
                "main().Activate();c.ChangeMinimumCompositionStateRequest(2,null,'GamepadModalPosition');return true})()") % PRE
    MOSTRAR = ("(()=>{const s=window.__sp;if(!s?.host?.isConnected)return false;s.host.style.visibility='';%s.AddMinimumCompositionStateRequest(2,'GamepadModalPosition');"
               "s.pt.SetIsEnabled(true);s.pt.Activate();s.pt.m_Root.BTakeFocus(3);delete window.__sp;return true})()") % COMP

    def estado():
        e = json.loads(pag.js(ESTADO))
        foco = subprocess.run("DISPLAY=:0 xprop -root GAMESCOPE_FOCUSED_APP", shell=True, capture_output=True, text=True).stdout.split("=")[-1].strip()
        e["delante"] = "Steam" if foco == "769" else "juego"
        e["vatios"] = _leer(PL1).strip()
        e["juego_vivo"] = bool(subprocess.run("pgrep -f '[s]cripts/carga.py'", shell=True, capture_output=True).stdout)
        try:
            v = json.load(open(os.path.expanduser("~/qam-tirones/carga-vivo.json")))
            e["fps"] = v["fps"] if time.time() - v["t"] < 5 else None
        except (OSError, ValueError, KeyError):
            e["fps"] = None
        return e

    try:
        cerrar()
        lanzar(pag, "fija --nivel 60 --minutos 30")
        time.sleep(12)
        for caso in casos:
            pag.js(CERRAR_PANEL); time.sleep(3)
            if caso != "cerrado":
                pag.js("window.__qamRail.cmd('abrir').then(()=>true)"); time.sleep(2)
            if caso == "escondido":
                pag.js(ESCONDER)
            time.sleep(8)  # que acabe la subida temporal de potencia
            fila = {"caso": caso, "antes": estado()}
            res["casos"].append(fila); guardar()
            base = dormido()
            if not a.sin_dormir:
                print(f"{caso}: duermo la consola; despiértala con el botón de encendido", flush=True)
                pag.js("(SteamClient.System.SuspendPC(),true)")
                limite = time.monotonic() + 120  # solo corre despierto: si no llegó a dormir, se nota
                while dormido() - base < 3 and time.monotonic() < limite:
                    time.sleep(2)
            fila["dormido_s"] = round(dormido() - base)
            time.sleep(15)
            pag = Pagina()
            fila["despues"] = estado()
            fila["cambios"] = diferencias(fila["antes"], fila["despues"])
            if caso == "escondido":
                fila["se_pudo_mostrar"] = pag.js(MOSTRAR)
                time.sleep(2)
            pag.js(CERRAR_PANEL); time.sleep(3)
            pag.js("window.__qamRail.cmd('abrir').then(()=>true)"); time.sleep(3)
            fila["abre_despues"] = json.loads(pag.js(ESTADO))["panel"]
            pag.js(CERRAR_PANEL); time.sleep(3)
            fila["al_cerrar"] = estado()
            guardar()
            print(caso, "· dormido", fila["dormido_s"], "s ·", fila["cambios"] or "sin cambios", "· abre después:", fila["abre_despues"], flush=True)
    except Exception as e:
        res["error"] = f"{type(e).__name__}: {e}"
        raise
    finally:
        res["fin"] = time.strftime("%F %T"); guardar()
        try:
            pag = Pagina(); pag.js(MOSTRAR); pag.js(CERRAR_PANEL)
        finally:
            cerrar()
        print(out)


if __name__ == "__main__":
    main()
