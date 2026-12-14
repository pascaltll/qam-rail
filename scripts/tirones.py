#!/usr/bin/env python3
"""Caza tirones: cruza cada parón de la interfaz de Steam con lo que pasaba en ese instante (script, maquetado, gráfica,
memoria, CPU) y dice la causa probable. Deja siempre un registro en ~/qam-tirones/.

  tirones.py comparar [--veces 6]              abre y cierra solo nuestro panel y el QAM de Steam (--fps N: además limitado)
  tirones.py vigilar [--minutos 10]            no toca nada: anota los parones mientras usas la consola
  tirones.py estudio --etiqueta fps40-15w      abre los tres menús varias veces y suma los datos a estudio.jsonl
  tirones.py animacion [--limites 60,40]       menú izquierdo: compara animaciones (actual, ninguna, solo deslizar, lenta)
  tirones.py ciegas                            las cuatro a ciegas; el orden queda en el registro
  tirones.py tabla                             resume el estudio por condición y menú (docs/estudio-fluidez.md)

«comparar» abre menús encima de lo que haya en pantalla. El límite de FPS se devuelve al valor que tenía.
No guarda nada escrito por el usuario: solo tiempos, cargas y nombres de funciones."""
import argparse, base64, glob, json, os, random, signal, socket, statistics, struct, subprocess, sys, threading, time, urllib.request

PARON_MS = 50  # un fotograma más largo que esto se nota
SALIDA = os.path.expanduser("~/qam-tirones")


# ---------------- clasificación (pura, probada en tests/py/test_tirones.py) ----------------
def clasificar(paron, loafs, muestras):
    """paron = {ini, dur} en ms; loafs = fotogramas lentos del navegador; muestras = lecturas del sistema."""
    ini, dur = paron["ini"], paron["dur"]
    fin = ini + dur
    solapan = [f for f in loafs if f["ini"] < fin and f["ini"] + f["dur"] > ini]
    scripts = sorted((s for f in solapan for s in f.get("scripts", [])), key=lambda s: -s["ms"])
    ms_script = min(dur, sum(s["ms"] for s in scripts))
    ms_estilo = min(dur, sum(f.get("estilo", 0) for f in solapan))
    dentro = [m for m in muestras if ini - 60 <= m["t"] <= fin + 60]
    d = {"script_ms": round(ms_script), "estilo_ms": round(ms_estilo), "grafica": None, "fallos": 0, "psi_mem_ms": 0, "psi_cpu_ms": 0,
         "script": (scripts[0]["quien"] if scripts else "")}
    if dentro:
        gpu = [m["gpu"] for m in dentro if m.get("gpu") is not None]
        d["grafica"] = round(sum(gpu) / len(gpu)) if gpu else None
        for clave, campo in (("fallos", "majflt"), ("psi_mem_ms", "psi_mem"), ("psi_cpu_ms", "psi_cpu")):
            d[clave] = round(max(0, dentro[-1].get(campo, 0) - dentro[0].get(campo, 0)))
    if muestras and not dentro:
        causa = "sin lecturas del sistema (revisar relojes)"
    elif ms_script >= 0.4 * dur:
        causa = "script"
    elif ms_estilo >= 0.4 * dur:
        causa = "estilo y maquetado"
    elif d["fallos"] > 50 or d["psi_mem_ms"] >= 0.3 * dur:
        causa = "memoria"
    elif d["grafica"] is not None and d["grafica"] >= 90:
        causa = "gráfica saturada"
    elif d["psi_cpu_ms"] >= 0.4 * dur:
        causa = "procesador ocupado"
    else:
        causa = "sin causa visible (composición o espera)"
    return causa, d


# ---------------- lecturas del sistema ----------------
def _leer(ruta):
    try:
        with open(ruta) as f:
            return f.read()
    except OSError:
        return ""


def _psi(que):
    for linea in _leer(f"/proc/pressure/{que}").splitlines():
        if linea.startswith("some"):
            return int(linea.rsplit("total=", 1)[1]) / 1000.0
    return 0.0


class Sistema(threading.Thread):
    """Una lectura cada 50 ms: gráfica, presión de CPU y memoria, fallos de página de la interfaz de Steam."""

    def __init__(self):
        super().__init__(daemon=True)
        self.muestras, self.vivo = [], True
        self.gpu = next(iter(glob.glob("/sys/class/drm/card*/device/gpu_busy_percent")), None)
        self.pids, self.visto = [], 0

    def _majflt(self):
        if time.time() - self.visto > 5:
            self.pids = [p for p in os.listdir("/proc") if p.isdigit() and _leer(f"/proc/{p}/comm").startswith("steamwebhelper")]
            self.visto = time.time()
        total = 0
        for p in self.pids:
            campos = _leer(f"/proc/{p}/stat").rsplit(")", 1)[-1].split()
            total += int(campos[9]) if len(campos) > 9 else 0
        return total

    def run(self):
        while self.vivo:
            gpu = _leer(self.gpu).strip() if self.gpu else ""
            self.muestras.append({"t": time.time() * 1000, "gpu": int(gpu) if gpu.isdigit() else None,
                                  "psi_mem": _psi("memory"), "psi_cpu": _psi("cpu"), "majflt": self._majflt()})
            del self.muestras[:-4000]
            time.sleep(0.05)


# ---------------- Steam (CDP) ----------------
class Pagina:
    def __init__(self, titulo="SharedJSContext"):
        pages = json.load(urllib.request.urlopen("http://127.0.0.1:8080/json", timeout=5))
        url = next(p["webSocketDebuggerUrl"] for p in pages if p["title"].startswith(titulo))
        self.s = socket.create_connection(("127.0.0.1", 8080), timeout=30)
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall(f"GET /{url.split('/', 3)[3]} HTTP/1.1\r\nHost: 127.0.0.1:8080\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode())
        self.f = self.s.makefile("rb")
        while self.f.readline() not in (b"\r\n", b""):
            pass
        self.n = 0

    def js(self, codigo):
        self.n += 1
        d = json.dumps({"id": self.n, "method": "Runtime.evaluate", "params": {"expression": codigo, "awaitPromise": True, "returnByValue": True}}).encode()
        m, n = os.urandom(4), len(d)
        h = b"\x81" + (bytes([128 | n]) if n < 126 else bytes([254]) + struct.pack(">H", n) if n < 65536 else bytes([255]) + struct.pack(">Q", n))
        self.s.sendall(h + m + bytes(b ^ m[i % 4] for i, b in enumerate(d)))
        buf = b""
        while True:
            b0, b1 = self.f.read(2)
            largo = b1 & 127
            if largo == 126:
                largo = struct.unpack(">H", self.f.read(2))[0]
            elif largo == 127:
                largo = struct.unpack(">Q", self.f.read(8))[0]
            buf += self.f.read(largo)
            if b0 & 128:
                r, buf = json.loads(buf), b""
                if r.get("id") == self.n:
                    return r.get("result", {}).get("result", {}).get("value")


DOC = 'DFL.getGamepadNavigationTrees().find(x=>String(x.id??x.m_ID)==="GamepadUI_Full_Root").m_Root.m_element.ownerDocument'

# Observa sin tocar nada: parones entre fotogramas de la ventana principal y los fotogramas lentos con su script.
OBSERVAR = """(()=>{const bp=%s,w=bp.defaultView;window.__tir?.parar();const T=window.__tir={parones:[],loafs:[],vivo:true,obs:[]};
let prev=0,oculto=bp.visibilityState!=='visible';const vis=()=>{oculto=true};bp.addEventListener('visibilitychange',vis);
const tick=()=>{if(!T.vivo)return;const t=Date.now();
if(prev&&!oculto&&t-prev>%d&&T.parones.length<500)T.parones.push({ini:prev,dur:t-prev,panel:!!bp.querySelector('[data-qrail-root]')});
oculto=bp.visibilityState!=='visible';prev=t;w.requestAnimationFrame(tick)};w.requestAnimationFrame(tick);
for(const win of [w,window]){try{const o=new win.PerformanceObserver(l=>{for(const e of l.getEntries()){if(T.loafs.length>=500)return;
T.loafs.push({ini:e.startTime+Date.now()-win.performance.now(),dur:e.duration,estilo:e.styleAndLayoutStart?e.startTime+e.duration-e.styleAndLayoutStart:0,
scripts:(e.scripts||[]).map(s=>({quien:[s.invoker,s.sourceFunctionName,((u)=>{const m=/plugins\\/([^\\/]+)\\//.exec(u);return m?'plugin '+decodeURIComponent(m[1]):u.split('?')[0].split('/').slice(-2).join('/')})(s.sourceURL||'')].filter(Boolean).join(' '),ms:s.duration}))})}});
o.observe({type:'long-animation-frame'});T.obs.push(o)}catch(e){}}
T.parar=()=>{T.vivo=false;T.obs.forEach(o=>o.disconnect());bp.removeEventListener('visibilitychange',vis)};return true})()""" % (DOC, PARON_MS)
RECOGER = "(()=>{const T=window.__tir;return T?{parones:T.parones.splice(0),loafs:T.loafs.slice()}:null})()"
PARAR = "(()=>{window.__tir?.parar();delete window.__tir;return true})()"

CERRAR_PANEL = """(async()=>{const bp=%s;const el=bp.querySelector('[data-qrail-root]');let f=el&&el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];
while(f){const q=f.memoizedProps||{};if(q.closeModal){q.closeModal();break}if(q.onClose){q.onClose();break}f=f.return}return true})()""" % DOC
MENU = "SteamUIStore.WindowStore.GamepadUIMainWindowInstance.MenuStore"
# El QAM de Steam de verdad. «MenuStore.OpenQuickAccessMenu()» lo intercepta el plugin y abre NUESTRO panel.
NATIVO = "(window.__qamRailNativo(),true)"


# ---------------- estudio: muchas condiciones, una sola tabla ----------------
def filas_resumen(filas):
    """Pura: agrupa las aperturas por (condición, menú): mediana, p90, máximo y % con parón > 100 ms."""
    grupos = {}
    for f in filas:
        grupos.setdefault((f["etiqueta"], f["menu"]), []).append(f)
    out = []
    for (etiqueta, menu), g in sorted(grupos.items()):
        peores = sorted(f["peor"] for f in g)
        medias = {}
        for campo in ("gpu", "mhz", "watts"):
            v = [f[campo] for f in g if f.get(campo) is not None]
            medias[campo] = round(statistics.mean(v)) if v else None
        out.append({"etiqueta": etiqueta, "menu": menu, "n": len(g), "mediana": round(statistics.median(peores)),
                    "p90": peores[min(len(peores) - 1, int(0.9 * len(peores)))], "max": peores[-1],
                    "pct_100": round(100 * sum(p > 100 for p in peores) / len(peores)), **medias})
    return out


def _sensor(*nombres):
    for n in nombres:
        ruta = next(iter(glob.glob(f"/sys/class/drm/card*/device/hwmon/*/{n}")), None)
        if ruta:
            return ruta
    return None


def menus():
    return {
        "menú izquierdo": (f"({MENU}.OpenMainMenu(),true)", "(DFL.Navigation.CloseSideMenus(),true)"),
        "panel QAM Rail": ("window.__qamRail.cmd('abrir').then(()=>true)", CERRAR_PANEL),
        "QAM de Steam": (NATIVO, "(DFL.Navigation.CloseSideMenus(),true)"),
    }


def estudio(pag, sis, etiqueta, veces, registro):
    vatios, reloj = _sensor("power1_average", "power1_input"), _sensor("freq1_input")
    enchufada = any(_leer(r).strip() == "1" for r in glob.glob("/sys/class/power_supply/A*/online"))
    pag.js(CERRAR_PANEL)
    time.sleep(1.5)
    for i in range(veces):
        for nombre, (abrir, cerrar) in menus().items():
            pag.js(OBSERVAR)
            time.sleep(0.4)
            pag.js(RECOGER)  # lo de antes de abrir no cuenta
            t0 = time.time() * 1000
            pag.js(abrir)
            potencia, mhz = [], []
            for _ in range(10):  # 1,5 s
                time.sleep(0.15)
                v, f = _leer(vatios).strip() if vatios else "", _leer(reloj).strip() if reloj else ""
                potencia += [int(v) / 1e6] if v.isdigit() else []
                mhz += [int(f) / 1e6] if f.isdigit() else []
            r = pag.js(RECOGER) or {"parones": [], "loafs": []}
            pag.js(PARAR)
            inf = informe(r["parones"], r["loafs"], sis.muestras)
            top = max(inf, key=lambda p: p["dur"], default=None)
            gpu = [m["gpu"] for m in sis.muestras if m["t"] >= t0 and m["gpu"] is not None]
            registro.write(json.dumps({"cuando": time.strftime("%F %T"), "etiqueta": etiqueta, "menu": nombre, "vuelta": i,
                                       "peor": top["dur"] if top else 0, "causa": top["causa"] if top else "", "parones": len(inf),
                                       "gpu": round(statistics.mean(gpu)) if gpu else None, "mhz": round(statistics.mean(mhz)) if mhz else None,
                                       "watts": round(statistics.mean(potencia), 1) if potencia else None, "enchufada": enchufada}, ensure_ascii=False) + "\n")
            registro.flush()
            pag.js(cerrar)
            time.sleep(2)


def tabla(ruta=None):
    filas = [json.loads(linea) for linea in _leer(ruta or f"{SALIDA}/estudio.jsonl").splitlines() if linea.strip()]
    print(f"{'condición':16} {'menú':16} {'n':>3} {'mediana':>8} {'p90':>6} {'máx':>6} {'>100ms':>7} {'gpu%':>5} {'MHz':>5} {'W':>4}")
    for f in filas_resumen(filas):
        print(f"{f['etiqueta'][:16]:16} {f['menu']:16} {f['n']:3} {f['mediana']:8} {f['p90']:6} {f['max']:6} {f['pct_100']:6}% {f['gpu'] or '-':>5} {f['mhz'] or '-':>5} {f['watts'] or '-':>4}")


# ---------------- animación del menú izquierdo ----------------
CURVA = "cubic-bezier(.16,.86,.43,.99)"
# Steam anima a la vez «transform» (0,3 s) y «width» (0,32 s, que obliga a remaquetar). "" = como viene.
ANIMACIONES = {
    "actual": "",
    "ninguna": "transition:none",
    "solo deslizar": f"transition:transform .3s {CURVA}",
    "lenta": "transition:transform .55s cubic-bezier(.2,.7,.2,1)",
}
DOC_MENU = 'DFL.getGamepadNavigationTrees().find(x=>/MainNavMenu/.test(String(x.id??x.m_ID))).m_Root.m_element.ownerDocument'
# La pieza que se desliza se busca por lo que anima (los nombres de clase de Steam cambian).
PONER = """((regla)=>{const d=%s,w=d.defaultView;d.getElementById('qam-tirones-anim')?.remove();
if(!window.__tirCls){const e=[...d.querySelectorAll('*')].find(x=>{const t=w.getComputedStyle(x).transition;return t.includes('transform 0.3s')&&t.includes('width')});
if(!e)return null;window.__tirCls=[...e.classList][0]}
if(regla){const s=d.createElement('style');s.id='qam-tirones-anim';s.textContent='.'+window.__tirCls+'{'+regla+'!important}';d.head.appendChild(s)}
return w.getComputedStyle(d.getElementsByClassName(window.__tirCls)[0]).transition})(%s)"""
QUITAR = "(()=>{%s.getElementById('qam-tirones-anim')?.remove();delete window.__tirCls;return true})()" % DOC_MENU
# Fotogramas que llega a pintar la ventana del menú en los 600 ms que dura la entrada.
CONTAR = """(()=>{const w=%s.defaultView;const t=[];const a=performance.now();const f=()=>{t.push(performance.now()-a);if(t[t.length-1]<600)w.requestAnimationFrame(f)};
w.requestAnimationFrame(f);window.__tirF=t;return true})()""" % DOC_MENU


def animacion_poner(pag, nombre):
    return pag.js(PONER % (DOC_MENU, json.dumps(ANIMACIONES[nombre])))


def animaciones(pag, sis, veces, fps, registro):
    abrir, cerrar = menus()["menú izquierdo"]
    nombres = list(ANIMACIONES)
    for i in range(veces):
        for nombre in (nombres if i % 2 == 0 else nombres[::-1]):
            if animacion_poner(pag, nombre) is None:
                raise SystemExit("no encuentro la pieza animada del menú (¿cambió Steam?)")
            pag.js(OBSERVAR)
            time.sleep(0.4)
            pag.js(RECOGER)
            pag.js(CONTAR)
            t0 = time.time() * 1000
            pag.js(abrir)
            time.sleep(1.5)
            r = pag.js(RECOGER) or {"parones": [], "loafs": []}
            cuadros = pag.js("window.__tirF") or []
            pag.js(PARAR)
            top = max(informe(r["parones"], r["loafs"], sis.muestras), key=lambda p: p["dur"], default=None)
            gpu = [m["gpu"] for m in sis.muestras if m["t"] >= t0 and m["gpu"] is not None]
            registro.write(json.dumps({"etiqueta": f"fps{fps}" if fps else "tal cual", "menu": "anim " + nombre, "peor": top["dur"] if top else 0,
                                       "gpu": round(statistics.mean(gpu)) if gpu else None, "cuadros": len(cuadros)}, ensure_ascii=False) + "\n")
            registro.flush()
            pag.js(cerrar)
            time.sleep(2)


def prueba_animacion(pag, sis, lista, veces, registro):
    original = limite_leer(pag)
    try:
        for fps in lista or [None]:
            if fps:
                limite_poner(pag, fps)
                time.sleep(5)
            animaciones(pag, sis, veces, fps, registro)
    finally:
        pag.js(QUITAR)
        if lista:
            limite_poner(pag, original[0], original[1])
        print("límite de FPS:", limite_leer(pag), "· animación del menú: la de Steam")


def a_ciegas(pag, ruta):
    """Cada animación, tres veces seguidas y en orden al azar; la persona dice qué número le gustó más."""
    orden = random.sample(list(ANIMACIONES), len(ANIMACIONES))
    abrir, cerrar = menus()["menú izquierdo"]
    try:
        for nombre in orden:
            animacion_poner(pag, nombre)
            for _ in range(3):
                pag.js(abrir)
                time.sleep(1.6)
                pag.js(cerrar)
                time.sleep(1.2)
            time.sleep(4)  # pausa larga: cambia de grupo
    finally:
        pag.js(QUITAR)
    with open(ruta, "w") as f:
        json.dump({i + 1: n for i, n in enumerate(orden)}, f, ensure_ascii=False)


def tabla_animacion():
    filas = [json.loads(x) for x in _leer(f"{SALIDA}/animacion.jsonl").splitlines() if x.strip()]
    for f in filas_resumen(filas):
        cuadros = [x["cuadros"] for x in filas if x["etiqueta"] == f["etiqueta"] and x["menu"] == f["menu"]]
        print(f"{f['etiqueta']:9} {f['menu']:20} n={f['n']:2} peor típico {f['mediana']:4} ms · máx {f['max']:4} · >100ms {f['pct_100']:3}% · fotogramas en 0,6 s {statistics.median(cuadros):.0f} · gpu {f['gpu']}%")


def informe(parones, loafs, muestras):
    out = []
    for p in parones:
        causa, d = clasificar(p, loafs, muestras)
        out.append({**p, "dur": round(p["dur"]), "causa": causa, **d})
    return out


# ---------------- límite de FPS de gamescope ----------------
def _xprop(*args):
    return subprocess.run(["xprop", "-root", *args], env={**os.environ, "DISPLAY": ":0"}, capture_output=True, text=True, timeout=5).stdout


def fps_actual():
    cola = _xprop("GAMESCOPE_FPS_LIMIT").rsplit("=", 1)
    return int(cola[1].strip()) if len(cola) == 2 and cola[1].strip().isdigit() else None


def fps_poner(valor):
    if valor is None:
        _xprop("-remove", "GAMESCOPE_FPS_LIMIT")
    else:
        _xprop("-f", "GAMESCOPE_FPS_LIMIT", "32c", "-set", "GAMESCOPE_FPS_LIMIT", str(valor))


def comparar(pag, sis, veces, fps):
    original = fps_actual()
    casos = {
        "panel": ("window.__qamRail.cmd('abrir').then(()=>true)", CERRAR_PANEL, None),
        "QAM de Steam": (f"({MENU}.OpenQuickAccessMenu(),true)", "(DFL.Navigation.CloseSideMenus(),true)", None),
    }
    if fps:
        casos[f"panel a {fps} FPS"] = ("window.__qamRail.cmd('abrir').then(()=>true)", CERRAR_PANEL, fps)
    res = {n: [] for n in casos}
    try:
        pag.js(CERRAR_PANEL)
        time.sleep(1.5)
        for _ in range(veces):
            for nombre, (abrir, cerrar, limite) in casos.items():
                pag.js(OBSERVAR)
                time.sleep(0.4)
                pag.js(RECOGER)  # lo de antes de abrir no cuenta
                t0 = time.time() * 1000
                if limite:
                    fps_poner(limite)  # a la vez que se abre, como haría el plugin
                pag.js(abrir)
                time.sleep(1.5)
                r = pag.js(RECOGER) or {"parones": [], "loafs": []}
                pag.js(PARAR)
                tramo = [m for m in sis.muestras if m["t"] >= t0]
                gpu = [m["gpu"] for m in tramo if m["gpu"] is not None]
                inf = informe(r["parones"], r["loafs"], sis.muestras)
                res[nombre].append({"peor": max([p["dur"] for p in inf], default=0), "grafica": round(statistics.mean(gpu)) if gpu else None, "parones": inf})
                pag.js(cerrar)
                if limite:
                    fps_poner(original)
                time.sleep(2)
    finally:
        fps_poner(original)
    return {"fps_original": original, "casos": res}


def resumen(res):
    print(f"(parón = fotograma de más de {PARON_MS} ms; «0» = ninguno)")
    for nombre, reps in res["casos"].items():
        peores = [r["peor"] for r in reps]
        gpu = [r["grafica"] for r in reps if r["grafica"] is not None]
        causas = {}
        for r in reps:
            for p in r["parones"]:
                causas[p["causa"]] = causas.get(p["causa"], 0) + 1
        print(f"{nombre:20} peor típico {statistics.median(peores):4.0f} ms · máximo {max(peores):4.0f} ms · con parón {sum(1 for x in peores if x)}/{len(peores)}"
              f" · gráfica {statistics.mean(gpu) if gpu else 0:.0f}% · causas {causas}")


# ---------------- límite de FPS de Steam (el mismo ajuste que escribe el panel; comprobado: cambia la carga de la gráfica) ----------------
def limite_leer(pag):
    return pag.js("['gamescope_app_target_framerate','gamescope_disable_framelimit'].map(n=>settingsStore.GetClientSetting(n)[0])")


def limite_poner(pag, meta, sin_limite=False):
    pag.js(f"(()=>{{settingsStore.GetClientSetting('gamescope_app_target_framerate')[1]({int(meta)});"
           f"settingsStore.GetClientSetting('gamescope_disable_framelimit')[1]({'true' if sin_limite else 'false'});return true}})()")


def turnos(lista, pasadas):
    """Pura: alterna las condiciones (ida y vuelta) para que un cambio de escena no caiga siempre en la misma."""
    return [v for i in range(pasadas) for v in (lista if i % 2 == 0 else lista[::-1])]


def estudio_fps(pag, sis, lista, veces, registro):
    original = limite_leer(pag)
    try:
        for fps in turnos(lista, 2):
            limite_poner(pag, fps)
            time.sleep(5)
            estudio(pag, sis, f"fps{fps}", max(1, veces // 2), registro)
    finally:
        limite_poner(pag, original[0], original[1])
        print("límite de FPS devuelto a", limite_leer(pag))


def vigilar(pag, sis, minutos, registro, lista=(), bloque=3):
    fin = time.time() + minutos * 60
    original = limite_leer(pag) if lista else None
    cambio, turno = 0.0, 0
    pag.js(OBSERVAR)
    n = 0
    try:
        while time.time() < fin:
            if lista and time.time() >= cambio:
                fps = lista[turno % len(lista)]
                turno, cambio = turno + 1, time.time() + bloque * 60
                limite_poner(pag, fps)
                registro.write(json.dumps({"bloque": fps, "ini": time.time() * 1000}) + "\n")
                registro.flush()
            time.sleep(2)
            r = pag.js(RECOGER)
            if r is None:
                pag.js(OBSERVAR)  # Steam recargó la página
                continue
            for p in informe(r["parones"], r["loafs"], sis.muestras):
                n += 1
                registro.write(json.dumps({"hora": time.strftime("%H:%M:%S", time.localtime(p["ini"] / 1000)), **p}, ensure_ascii=False) + "\n")
                registro.flush()
    finally:
        pag.js(PARAR)
        if original:
            limite_poner(pag, original[0], original[1])
    return n


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("modo", choices=("comparar", "vigilar", "estudio", "tabla", "animacion", "ciegas"))
    ap.add_argument("--veces", type=int, default=6)
    ap.add_argument("--etiqueta", default="", help="estudio: nombre de la condición, p. ej. fps40-15w")
    ap.add_argument("--limites", default="", help="estudio y vigilar: límites de FPS que se ponen solos, p. ej. 60,40,30 (al acabar vuelve el tuyo)")
    ap.add_argument("--bloque", type=float, default=3, help="vigilar con --limites: minutos por límite")
    ap.add_argument("--fps", type=int, default=0, help="además, limitar a N FPS al abrir (con xprop no se notó efecto)")
    ap.add_argument("--minutos", type=float, default=10)
    a = ap.parse_args()
    if a.modo == "tabla":
        return tabla()
    limites = [int(x) for x in a.limites.split(",") if x.strip()]
    if a.modo == "estudio" and not (a.etiqueta or limites):
        ap.error("estudio necesita --etiqueta o --limites")
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))  # que los «finally» devuelvan el límite de FPS
    os.makedirs(SALIDA, exist_ok=True)
    marca = time.strftime("%Y%m%d-%H%M%S")
    sis = Sistema()
    sis.start()
    pag = Pagina()
    if a.modo == "comparar":
        res = comparar(pag, sis, a.veces, a.fps)
        ruta = f"{SALIDA}/{marca}-comparar.json"
        with open(ruta, "w") as f:
            json.dump(res, f, ensure_ascii=False, indent=1)
        resumen(res)
        print("límite de FPS ahora:", fps_actual())
    elif a.modo == "animacion":
        ruta = f"{SALIDA}/animacion.jsonl"
        with open(ruta, "a") as f:
            prueba_animacion(pag, sis, limites, a.veces, f)
        tabla_animacion()
    elif a.modo == "ciegas":
        ruta = f"{SALIDA}/{marca}-ciegas.json"
        a_ciegas(pag, ruta)
    elif a.modo == "estudio":
        ruta = f"{SALIDA}/estudio.jsonl"
        with open(ruta, "a") as f:
            if limites:
                estudio_fps(pag, sis, limites, a.veces, f)
            else:
                estudio(pag, sis, a.etiqueta, a.veces, f)
        tabla()
    else:
        ruta = f"{SALIDA}/{marca}-vigilar.jsonl"
        with open(ruta, "w") as f:
            print("parones anotados:", vigilar(pag, sis, a.minutos, f, limites, a.bloque))
    sis.vivo = False
    print("registro:", ruta)


if __name__ == "__main__":
    main()
