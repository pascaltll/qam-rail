#!/usr/bin/env python3
"""Carga propia para medir: satura la gráfica (y si se pide la memoria y la CPU) por escalones y anota dónde cae el rendimiento.

  carga.py rampa [--segundos 12]      sube carga gráfica, memoria y CPU; al final dice dónde deja de llegar a 60 FPS
  carga.py fija --nivel 140           carga constante (para medir los menús encima con tirones.py); se cierra con ESC o B
  carga.py escenas --minutos 30       imita tipos de juego en bucle (lo usa resistencia.py)
  carga.py fija --cpu 12 --llenar 1500 --copiar 4    CPU a tope, RAM llena (deja 1,5 GB libres) y memoria en movimiento
  carga.py rampa --prueba             comprobación rápida sin pantalla (ventana pequeña, escalones de 1 s)

Seguridad: se para solo si la gráfica o la CPU llegan a 95 °C, si un fotograma tarda más de medio segundo o si queda
menos de 1 GB de RAM. Registro en ~/qam-tirones/carga-*.json. Solo lee sensores: no cambia potencia ni ventiladores."""
import argparse, ctypes, glob, json, multiprocessing, os, random, signal, statistics, sys, threading, time

SALIDA = os.path.expanduser("~/qam-tirones")
TEMP_MAX = 95
OBJETIVO_FPS = 60

# ---------------- cálculo (puro, probado en tests/py/test_carga.py) ----------------
def plan(segundos):
    """Escalones: una cosa sube cada vez, para saber qué es lo que hace caer el rendimiento."""
    gpu = [{"fase": "gráfica", "nivel": n, "mem": 256, "cpu": 0} for n in (10, 25, 50, 90, 140, 220, 320)]
    mem = [{"fase": "memoria", "nivel": 50, "mem": m, "cpu": 0} for m in (256, 1024, 2048)]
    cpu = [{"fase": "cpu+gráfica", "nivel": 90, "mem": 256, "cpu": c} for c in (0, 4, 8)]
    return [{**e, "segundos": segundos} for e in gpu + mem + cpu]


# Perfiles que imitan juegos: cuánta gráfica, memoria y CPU piden, y si dan tirones de carga.
PERFILES = (
    ("indie ligero", 25, 256, 0, False), ("acción media", 90, 768, 2, False), ("mundo abierto", 140, 2048, 4, True),
    ("estrategia (CPU)", 50, 512, 6, False), ("AAA pesado", 260, 1536, 3, False), ("pantalla de carga", 10, 2048, 8, True),
    ("menú o pausa", 10, 256, 0, False),
)


def escenas(minutos, segundos):
    """Los perfiles en bucle hasta cubrir el tiempo pedido."""
    n = max(1, int(minutos * 60 // segundos))
    return [{"fase": p[0], "nivel": p[1], "mem": p[2], "cpu": p[3], "tirones": p[4], "segundos": segundos}
            for p in (PERFILES[i % len(PERFILES)] for i in range(n))]


SUELO_RAM_MB = 1500  # al llenar la memoria nunca se baja de aquí (por debajo de 1 GB el benchmark se para)


def cuanto_llenar(disponible_mb, suelo_mb):
    """MB que se pueden ocupar dejando libre el suelo. Se calcula una vez: perseguir al intercambio acabaría matando cosas."""
    return max(0, int(disponible_mb - max(suelo_mb, SUELO_RAM_MB)))


def resumir(ms, lecturas):
    """ms = duración de cada fotograma; lecturas = sensores. Devuelve FPS, el 1 % peor y las medias."""
    if not ms:
        return {"fps": 0, "fps_1": 0, "p99_ms": 0}
    orden = sorted(ms)
    peores = orden[-max(1, len(orden) // 100):]
    r = {"fps": round(1000 / statistics.mean(ms), 1), "fps_1": round(1000 / statistics.mean(peores), 1),
         "p99_ms": round(orden[min(len(orden) - 1, int(0.99 * len(orden)))], 1)}
    for k in sorted({k for x in lecturas for k in x}):
        v = [x[k] for x in lecturas if x.get(k) is not None]
        if v:
            r[k] = round(max(v) if k.startswith("temp") else statistics.mean(v), 1)
    return r


def conclusiones(res):
    """Dónde cae: primer escalón de cada fase por debajo del objetivo, y si la gráfica bajó su reloj estando a tope."""
    out = []
    for fase in dict.fromkeys(r["fase"] for r in res):
        g = [r for r in res if r["fase"] == fase]
        caida = next((r for r in g if r["fps"] < OBJETIVO_FPS * 0.95), None)
        que = {"fija": "nivel", "gráfica": "nivel", "memoria": "mem", "cpu+gráfica": "cpu"}[fase]
        out.append(f"{fase}: baja de {OBJETIVO_FPS} FPS con {que}={caida[que]} ({caida['fps']} FPS)" if caida else f"{fase}: aguanta {OBJETIVO_FPS} FPS en todos los escalones")
    tope = max((r.get("mhz", 0) for r in res), default=0)
    recorte = [r for r in res if r.get("gpu", 0) >= 95 and r.get("mhz", tope) < 0.85 * tope]
    if recorte:
        out.append(f"recorte de reloj con la gráfica a tope: {round(recorte[0]['mhz'])} de {round(tope)} MHz (calor o potencia)")
    return out


# ---------------- sensores ----------------
def _leer(ruta):
    try:
        with open(ruta) as f:
            return f.read().strip()
    except OSError:
        return ""


def _hwmon(nombre, archivo):
    for h in glob.glob("/sys/class/hwmon/hwmon*"):
        if _leer(f"{h}/name") == nombre:
            return f"{h}/{archivo}"
    return ""


class Sensores:
    def __init__(self):
        gpu = next(iter(glob.glob("/sys/class/drm/card*/device/gpu_busy_percent")), "")
        d = os.path.dirname(gpu)
        self.rutas = {"gpu": (gpu, 1), "vram_mb": (f"{d}/mem_info_vram_used", 1 / 1048576), "gtt_mb": (f"{d}/mem_info_gtt_used", 1 / 1048576),
                      "temp_gpu": (_hwmon("amdgpu", "temp1_input"), 1e-3), "temp_cpu": (_hwmon("k10temp", "temp1_input"), 1e-3),
                      "watts": (_hwmon("amdgpu", "power1_average"), 1e-6), "mhz": (_hwmon("amdgpu", "freq1_input"), 1e-6),
                      "vent_rpm": (_hwmon("asus", "fan1_input"), 1),
                      "tdp_w": ("/sys/class/firmware-attributes/asus-armoury/attributes/ppt_pl1_spl/current_value", 1)}

    def leer(self):
        out = {}
        for k, (ruta, factor) in self.rutas.items():
            v = _leer(ruta) if ruta else ""
            out[k] = int(v) * factor if v.lstrip("-").isdigit() else None
        mem = {x.split(":")[0]: int(x.split()[1]) / 1024 for x in _leer("/proc/meminfo").splitlines() if x}
        out["ram_libre_mb"] = mem.get("MemAvailable")
        out["swap_mb"] = mem.get("SwapTotal", 0) - mem.get("SwapFree", 0)
        return out


def _quemar():
    x = 1.0
    while True:
        x = (x * 1.000001) % 1000.0


def _llenar(mb):
    # Si el sistema se queda sin memoria, que cierre este proceso antes que nada más.
    try:
        with open("/proc/self/oom_score_adj", "w") as f:
            f.write("1000")
    except OSError:
        pass
    signal.signal(signal.SIGTERM, signal.SIG_DFL)
    patron = os.urandom(1 << 20)  # no se comprime: ocupa de verdad
    bloques = []
    for _ in range(mb):
        bloques.append(bytearray(patron))
    while True:
        time.sleep(1)


def _copiar():
    signal.signal(signal.SIGTERM, signal.SIG_DFL)
    a, b = bytearray(os.urandom(1 << 20) * 64), bytearray(64 << 20)
    while True:
        b[:] = a
        a[:] = b


def rotulo_texto(progreso, ahora, paso, total):
    """Lo que se lee en pantalla. progreso = lo que deja matriz.py ({"texto", "fin"}) o None si se corre suelto."""
    partes = []
    if progreso:
        s = max(0, int(progreso.get("fin", ahora) - ahora))
        partes = [progreso.get("texto", ""), f"faltan {s // 60}:{s % 60:02d}"]
    partes.insert(1 if progreso else 0, f"escalón {paso} de {total}" if total > 1 else "midiendo menús")
    return "  ·  ".join(partes) + "  ·  no tocar (B o ESC cierran)"


def vigilar_limite(meta, estado):
    """Steam vuelve a poner el límite del juego a los pocos segundos de abrirlo: se quita cada vez que reaparece."""
    from tirones import Pagina, limite_leer, limite_poner
    pag = Pagina()
    while estado["vivo"]:
        try:
            if not limite_leer(pag)[1]:
                limite_poner(pag, meta, True)
                estado["veces"] += 1
        except Exception:  # Steam ocupado: se reintenta
            pass
        time.sleep(1)


# ---------------- dibujo ----------------
SOMBRA = """#version 120
uniform int nivel; uniform float t; uniform sampler2D tex[8];
void main(){ vec2 p = gl_FragCoord.xy / 640.0; vec2 u = p * 0.31; vec3 c = vec3(0.0); vec2 z = p;
 for (int i = 0; i < nivel; i++) { z = fract(vec2(z.x*z.x - z.y*z.y, 2.0*z.x*z.y) * 0.55 + p * 0.4 + 0.05*sin(t + float(i)));
   c += 0.5 + 0.5*cos(vec3(0.0, 2.0, 4.0) + z.x*3.0 + float(i)*0.1); }
 c /= float(max(nivel, 1));
 vec3 m = texture2D(tex[0], u).rgb + texture2D(tex[1], u+0.13).rgb + texture2D(tex[2], u+0.29).rgb + texture2D(tex[3], u+0.41).rgb
        + texture2D(tex[4], u+0.53).rgb + texture2D(tex[5], u+0.67).rgb + texture2D(tex[6], u+0.71).rgb + texture2D(tex[7], u+0.83+z*0.002).rgb;
 gl_FragColor = vec4(c*0.8 + m*0.025, 1.0); }"""
LADO = 2048
MB_TEXTURA = LADO * LADO * 4 // 1048576  # 16


class Escena:
    def __init__(self, pygame, ancho, alto, completa):
        self.pg = pygame
        banderas = pygame.OPENGL | pygame.DOUBLEBUF | (pygame.FULLSCREEN if completa else 0)
        pygame.display.set_mode((0, 0) if completa else (ancho, alto), banderas, vsync=0)
        pygame.display.set_caption("QAM Benchmark")
        lib = ctypes.CDLL("libGL.so.1")
        lib.glXGetProcAddressARB.restype = ctypes.c_void_p
        lib.glXGetProcAddressARB.argtypes = [ctypes.c_char_p]

        def fn(nombre, res, *args):
            return ctypes.CFUNCTYPE(res, *args)(lib.glXGetProcAddressARB(nombre.encode()))

        I, U, F, P = ctypes.c_int, ctypes.c_uint, ctypes.c_float, ctypes.c_void_p
        self.vp, self.rect = fn("glViewport", None, I, I, I, I), fn("glRectf", None, F, F, F, F)
        self.finish, self.activa = fn("glFinish", None), fn("glActiveTexture", None, U)
        self.gen, self.bind = fn("glGenTextures", None, I, ctypes.POINTER(U)), fn("glBindTexture", None, U, U)
        self.imagen, self.param = fn("glTexImage2D", None, U, I, I, I, I, I, U, U, P), fn("glTexParameteri", None, U, U, I)
        self.borrar = fn("glDeleteTextures", None, I, ctypes.POINTER(U))
        self.u1i, self.u1f = fn("glUniform1i", None, I, I), fn("glUniform1f", None, I, F)
        self.usar = fn("glUseProgram", None, U)
        self.pos, self.pixeles = fn("glWindowPos2i", None, I, I), fn("glDrawPixels", None, I, I, U, U, ctypes.c_char_p)
        self.letra, self.rotulo_img = None, None
        sombra = fn("glCreateShader", U, U)(0x8B30)
        texto = ctypes.c_char_p(SOMBRA.encode())
        fn("glShaderSource", None, U, I, ctypes.POINTER(ctypes.c_char_p), P)(sombra, 1, ctypes.byref(texto), None)
        fn("glCompileShader", None, U)(sombra)
        ok = I()
        fn("glGetShaderiv", None, U, U, ctypes.POINTER(I))(sombra, 0x8B81, ctypes.byref(ok))
        if not ok.value:
            log = ctypes.create_string_buffer(2000)
            fn("glGetShaderInfoLog", None, U, I, P, ctypes.c_char_p)(sombra, 2000, None, log)
            raise SystemExit("el sombreador no compila: " + log.value.decode())
        prog = fn("glCreateProgram", U)()
        fn("glAttachShader", None, U, U)(prog, sombra)
        fn("glLinkProgram", None, U)(prog)
        self.usar(prog)
        self.prog = prog
        loc = fn("glGetUniformLocation", I, U, ctypes.c_char_p)
        self.nivel, self.t = loc(prog, b"nivel"), loc(prog, b"t")
        for i in range(8):
            self.u1i(loc(prog, f"tex[{i}]".encode()), i)
        ancho, alto = pygame.display.get_surface().get_size()
        self.vp(0, 0, ancho, alto)
        self.tam = (ancho, alto)
        self.texturas, self.n = [], 0
        self.datos = os.urandom(LADO * LADO * 4)

    def memoria(self, mb):
        quiero = max(8, mb // MB_TEXTURA)
        while len(self.texturas) < quiero:
            t = ctypes.c_uint()
            self.gen(1, ctypes.byref(t))
            self.bind(0x0DE1, t.value)
            self.param(0x0DE1, 0x2801, 0x2601)  # filtro lineal, sin mipmaps
            self.imagen(0x0DE1, 0, 0x8058, LADO, LADO, 0, 0x1908, 0x1401, self.datos)
            self.texturas.append(t.value)
        while len(self.texturas) > quiero:
            self.borrar(1, ctypes.byref(ctypes.c_uint(self.texturas.pop())))
        self.finish()

    def rotulo(self, texto):
        if self.letra is None:
            self.pg.font.init()
            self.letra = self.pg.font.Font(None, max(18, self.tam[1] // 26))
        img = self.letra.render(f"  {texto}  ", True, (243, 236, 222), (42, 38, 33))
        self.rotulo_img = (img.get_width(), img.get_height(), self.pg.image.tobytes(img, "RGBA", True))

    def cuadro(self, nivel):
        # Cada fotograma usa otras ocho: así todas se quedan en uso, no solo ocupando sitio.
        for i in range(8):
            self.activa(0x84C0 + i)
            self.bind(0x0DE1, self.texturas[(self.n * 8 + i) % len(self.texturas)])
        self.n += 1
        self.u1i(self.nivel, nivel)
        self.u1f(self.t, self.n * 0.016)
        self.rect(-1.0, -1.0, 1.0, 1.0)
        if self.rotulo_img:
            w, h, datos = self.rotulo_img
            self.usar(0)
            self.pos(max(0, (self.tam[0] - w) // 2), max(0, self.tam[1] - h - 8))
            self.pixeles(w, h, 0x1908, 0x1401, datos)
            self.usar(self.prog)
        self.pg.display.flip()  # sin glFinish: si la CPU espera cada fotograma, la gráfica no sube de reloj

    def salir(self):
        for e in self.pg.event.get():
            if e.type == self.pg.QUIT or (e.type == self.pg.KEYDOWN and e.key == self.pg.K_ESCAPE) or (e.type == self.pg.JOYBUTTONDOWN and e.button == 1):
                return True
        return False


def escalon(escena, sensores, e, calentar, procesos, paso=1, total=1):
    escena.memoria(e["mem"])
    while len(procesos) < e["cpu"]:
        p = multiprocessing.Process(target=_quemar, daemon=True)
        p.start()
        procesos.append(p)
    while len(procesos) > e["cpu"]:
        procesos.pop().terminate()
    ms, lecturas, motivo = [], [], ""
    inicio = antes = time.perf_counter()
    siguiente = 0.0
    vivo, cuenta = time.perf_counter(), 0
    while time.perf_counter() - inicio < calentar + e["segundos"]:
        # Los tirones de carga: cada 6 s, medio segundo con el triple de trabajo.
        pico = e.get("tirones") and (time.perf_counter() - inicio) % 6 < 0.5
        escena.cuadro(min(320, e["nivel"] * 3) if pico else e["nivel"])
        ahora = time.perf_counter()
        dura, antes = (ahora - antes) * 1000, ahora
        if ahora >= siguiente:
            siguiente = ahora + 0.25
            progreso = _leer(f"{SALIDA}/progreso.json")
            escena.rotulo(rotulo_texto(json.loads(progreso) if progreso else None, time.time(), paso, total))
            s = sensores.leer()
            if max(s.get("temp_gpu") or 0, s.get("temp_cpu") or 0) >= TEMP_MAX:
                motivo = f"temperatura de {TEMP_MAX} °C"
            elif (s.get("ram_libre_mb") or 9999) < 1024:
                motivo = "queda menos de 1 GB de RAM"
            if ahora - inicio >= calentar:
                lecturas.append(s)
        if ahora - inicio >= calentar:
            ms.append(dura)
        cuenta += 1
        if ahora - vivo >= 1:  # lo lee condiciones.py mientras mide
            with open(f"{SALIDA}/carga-vivo.json", "w") as f:
                json.dump({"t": time.time(), "fps": round(cuenta / (ahora - vivo), 1)}, f)
            vivo, cuenta = ahora, 0
        if dura > (5000 if e["fase"] == "fija" or "tirones" in e else 500) and len(ms) > 3:  # en las escenas un parón es un dato, no un motivo para parar
            motivo = "un fotograma tardó más de medio segundo"
        if escena.salir():
            motivo = "cerrado por la persona"
        if motivo:
            break
    return {**e, **resumir(ms, lecturas)}, motivo


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("modo", nargs="?", default="rampa", choices=("rampa", "fija", "escenas"))
    ap.add_argument("--segundos", type=float, default=12)
    ap.add_argument("--nivel", type=int, default=90)
    ap.add_argument("--memoria", type=int, default=512)
    ap.add_argument("--minutos", type=float, default=10, help="fija: se cierra solo")
    ap.add_argument("--prueba", action="store_true")
    ap.add_argument("--cpu", type=int, default=0, help="fija: procesos quemando CPU")
    ap.add_argument("--llenar", type=int, default=0, help="fija: ocupar RAM hasta dejar libres estos MB")
    ap.add_argument("--copiar", type=int, default=0, help="fija: procesos copiando memoria sin parar")
    a = ap.parse_args()
    if a.prueba:
        os.environ["SDL_VIDEODRIVER"] = "offscreen"
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: sys.exit(0))
    os.makedirs(SALIDA, exist_ok=True)
    if not a.prueba and not sys.stdout.isatty():  # lanzado por Steam: todo queda en un registro
        sys.stdout = sys.stderr = open(f"{SALIDA}/carga.log", "a", buffering=1)
    import pygame

    pygame.init()
    pygame.joystick.init()
    mandos = [pygame.joystick.Joystick(i) for i in range(pygame.joystick.get_count())]  # noqa: F841 (para recibir sus botones)
    escena = Escena(pygame, 320 if a.prueba else 1920, 180 if a.prueba else 1080, not a.prueba)
    pygame.mouse.set_visible(False)
    sensores, procesos, res = Sensores(), [], []
    # En la rampa el límite de FPS de Steam taparía dónde cae: se quita mientras dura y se devuelve.
    pag, original = None, None
    estado = {"vivo": False, "veces": 0}
    if a.modo == "rampa" and not a.prueba:
        try:
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
            from tirones import Pagina, limite_leer, limite_poner
            pag = Pagina()
            original = limite_leer(pag)
            previo = f"{SALIDA}/limite-previo.json"
            if os.path.exists(previo):  # una pasada anterior se cortó sin devolverlo: ese es el bueno
                original = json.loads(_leer(previo))
            with open(previo, "w") as f:
                json.dump(original, f)
            limite_poner(pag, original[0], True)
            estado = {"vivo": True, "veces": 0}
            threading.Thread(target=vigilar_limite, args=(original[0], estado), daemon=True).start()
        except Exception as e:  # sin Steam: se mide con el límite que haya
            print("no se pudo quitar el límite de FPS:", e)
    if a.modo == "fija":
        pasos = [{"fase": "fija", "nivel": a.nivel, "mem": a.memoria, "cpu": a.cpu, "segundos": a.minutos * 60}]
    elif a.modo == "escenas":
        pasos = escenas(a.minutos, 1 if a.prueba else a.segundos)[:3 if a.prueba else None]
    else:
        pasos = plan(1 if a.prueba else a.segundos)
        if a.prueba:
            pasos = [pasos[0], pasos[7], pasos[-2]]
    ruta = f"{SALIDA}/carga-{time.strftime('%Y%m%d-%H%M%S')}.json"
    motivo = ""
    extra = []
    try:
        if a.modo == "fija":
            escena.memoria(a.memoria)  # primero las texturas: en la APU salen de la misma RAM
            mb = cuanto_llenar(sensores.leer()["ram_libre_mb"], a.llenar) if a.llenar else 0
            extra = ([multiprocessing.Process(target=_llenar, args=(mb,), daemon=True)] if mb else []) + \
                    [multiprocessing.Process(target=_copiar, daemon=True) for _ in range(a.copiar)]
            for p in extra:
                p.start()
        for i, e in enumerate(pasos, 1):
            antes = estado["veces"]
            r, motivo = escalon(escena, sensores, e, 0.3 if a.prueba else 3, procesos, i, len(pasos))
            r["limite_reaplicado"] = estado["veces"] - antes
            res.append(r)
            with open(ruta, "w") as f:
                json.dump({"pantalla": escena.tam, "parado": motivo, "escalones": res}, f, ensure_ascii=False, indent=1)
            print(f"{r['fase']:12} nivel {r['nivel']:3} mem {r['mem']:4} cpu {r['cpu']} → {r['fps']:6} FPS (1 %: {r['fps_1']}) · gpu {r.get('gpu', '-')}% "
                  f"{r.get('mhz', '-')} MHz {r.get('watts', '-')} W · {r.get('temp_gpu', '-')}/{r.get('temp_cpu', '-')} °C · {r.get('vent_rpm', '-')} rpm", flush=True)
            if motivo:
                print("parado:", motivo)
                break
    finally:
        for p in procesos + extra:
            p.terminate()
        pygame.quit()
        if original:
            estado["vivo"] = False
            time.sleep(1.2)
            limite_poner(pag, original[0], original[1])
            os.remove(f"{SALIDA}/limite-previo.json")
    if a.modo == "rampa":
        for c in conclusiones(res):
            print("•", c)
    print("registro:", ruta)


if __name__ == "__main__":
    main()
