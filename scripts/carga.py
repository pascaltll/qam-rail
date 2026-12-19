#!/usr/bin/env python3
"""Carga propia para medir: satura la gráfica (y si se pide la memoria y la CPU) por escalones y anota dónde cae el rendimiento.

  carga.py rampa [--segundos 12]      sube carga gráfica, memoria y CPU; al final dice dónde deja de llegar a 60 FPS
  carga.py fija --nivel 140           carga constante (para medir los menús encima con tirones.py); se cierra con ESC o B
  carga.py escenas --minutos 30       imita tipos de juego en bucle (lo usa resistencia.py)
  carga.py juego --tipo medio --minutos 10 [--semilla 7] [--adaptar]
                                      partida inventada: bajo, medio o alto; momentos al azar (explorar, combate, ciudad,
                                      carga, pausa), memoria que sube y baja, muchos objetos y menú de pausa (Start).
                                      Con la misma semilla sale la misma partida. Además de dibujar imita lo que hace un
                                      juego: leer disco, subir texturas, red (solo local), sonido (en silencio), guardados,
                                      CPU en cada fotograma y tirones (scripts/ambiente.py; --sin-ambiente lo quita).
                                      --adaptar ajusta la gráfica para
                                      sostener los FPS del tipo (para estresar; NO para comparar versiones o potencias)
  carga.py fija --cpu 12 --llenar 1500 --copiar 4    CPU a tope, RAM llena (deja 1,5 GB libres) y memoria en movimiento
  carga.py rampa --prueba             comprobación rápida sin pantalla (ventana pequeña, escalones de 1 s)

Seguridad: se para solo si la gráfica o la CPU llegan a 95 °C, si un fotograma tarda más de medio segundo o si queda
menos de 1 GB de RAM. Registro en ~/qam-tirones/carga-*.json. Solo lee sensores: no cambia potencia ni ventiladores."""
import argparse, ctypes, glob, json, multiprocessing, os, random, re, signal, statistics, sys, threading, time

SALIDA = os.path.expanduser("~/qam-tirones")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ambiente import Ambiente  # noqa: E402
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


# Modo «juego»: tres niveles. gpu = vueltas del sombreador, objetos = rectángulos sueltos (llamadas de dibujo).
TIPOS = {
    "bajo":  {"fps": 60, "gpu": 30,  "mem": (192, 512),   "cpu": 1, "objetos": 250},
    "medio": {"fps": 60, "gpu": 90,  "mem": (512, 1280),  "cpu": 3, "objetos": 900},
    "alto":  {"fps": 40, "gpu": 220, "mem": (1024, 2560), "cpu": 5, "objetos": 2500},
}
# momento: (peso, gráfica, cpu, objetos, tirones) como fracción de lo del tipo
MOMENTOS = {
    "explorar": (5, 1.0, 0.6, 0.6, False), "combate": (3, 1.3, 1.0, 1.0, False), "ciudad": (2, 0.9, 1.0, 1.6, False),
    "carga": (1, 0.1, 1.6, 0.0, True), "pausa": (1, 0.1, 0.0, 0.0, False),
}


def guion(tipo, minutos, semilla):
    """Puro: la partida como lista de momentos de 5 a 15 s. La misma semilla da la misma partida.
    Cada partida sale algo más pesada o más ligera que la normal de su tipo (±15 %), y cada momento varía un poco más
    (±8 %); el total nunca pasa de ±20 %, así un «medio» no llega a parecer «bajo» ni «alto»."""
    t, az = TIPOS[tipo], random.Random(semilla)
    partida = az.uniform(0.85, 1.15)
    nombres, pesos = list(MOMENTOS), [m[0] for m in MOMENTOS.values()]
    pasos, total, previo = [], 0, ""
    while total < minutos * 60:
        nombre = az.choices(nombres, pesos)[0]
        if nombre == previo and nombre in ("carga", "pausa"):
            continue
        _, g, c, o, tirones = MOMENTOS[nombre]
        dura = min(az.randint(5, 15), max(1, int(minutos * 60 - total)))
        k = min(1.2, max(0.8, partida * az.uniform(0.92, 1.08)))
        pasos.append({"fase": nombre, "nivel": max(5, min(320, round(t["gpu"] * g * k))), "mem": az.randrange(t["mem"][0], t["mem"][1] + 1, 64),
                      "cpu": min(8, round(t["cpu"] * c * k)), "objetos": round(t["objetos"] * o * k), "tirones": tirones, "intensidad": round(k, 2),
                      "pausa": nombre == "pausa", "fps": t["fps"], "segundos": dura})
        total, previo = total + dura, nombre
    return pasos


def ajustar(factor, fps, objetivo, gpu):
    """Puro: cuánto escalar la gráfica para sostener los FPS. Baja si no llega; sube si llega y la gráfica va sobrada."""
    if fps < objetivo * 0.9:
        factor *= 0.85
    elif fps >= objetivo * 0.97 and gpu is not None and gpu < 70:
        factor *= 1.1
    return min(3.0, max(0.2, factor))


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


def bytes_disco(texto):
    """Bytes leídos desde el arranque por los discos reales (no particiones ni virtuales) en /proc/diskstats. Puro."""
    total = 0
    for linea in texto.splitlines():
        c = linea.split()
        if len(c) > 5 and re.fullmatch(r"nvme\d+n\d+|mmcblk\d+|sd[a-z]+|vd[a-z]+", c[2]):
            total += int(c[5]) * 512
    return total


def bytes_red(texto):
    """Bytes recibidos y enviados por las interfaces reales (sin el bucle local) en /proc/net/dev. Puro."""
    total = 0
    for linea in texto.splitlines()[2:]:
        nombre, _, resto = linea.partition(":")
        c = resto.split()
        if len(c) > 8 and nombre.strip() != "lo":
            total += int(c[0]) + int(c[8])
    return total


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
        ahora = _leer("/proc/stat").split("\n")[0].split()[1:]
        if ahora:
            total, quieto = sum(map(int, ahora)), int(ahora[3]) + int(ahora[4])
            antes, self.cpu_antes = getattr(self, "cpu_antes", None), (total, quieto)
            out["cpu_pct"] = round(100 * (1 - (quieto - antes[1]) / (total - antes[0])), 1) if antes and total > antes[0] else None
        ahora_t, contadores = time.monotonic(), (bytes_disco(_leer("/proc/diskstats")), bytes_red(_leer("/proc/net/dev")))
        antes_c = getattr(self, "contadores", None)
        self.contadores = (ahora_t, *contadores)
        if antes_c and ahora_t > antes_c[0]:  # lo que el equipo lee de disco y mueve por la red, no solo este programa
            dt = ahora_t - antes_c[0]
            out["disco_mb_s"] = round(max(0, contadores[0] - antes_c[1]) / 1048576 / dt, 1)
            out["red_kb_s"] = round(max(0, contadores[1] - antes_c[2]) / 1024 / dt)
        out["ram_libre_mb"] = mem.get("MemAvailable")
        out["swap_mb"] = mem.get("SwapTotal", 0) - mem.get("SwapFree", 0)
        return out


def _quemar():
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):  # sin esto hereda el manejador del padre y se cuelga al salir
        signal.signal(s, signal.SIG_DFL)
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
        self.color = fn("glColor3f", None, F, F, F)
        self.factor, self.adaptar = 1.0, False
        self.objetos, self.pausa, self.juego, self.opcion, self.entradas, self.menu_img = 0, False, False, 0, 0, []
        az = random.Random(1)
        self.cosas = [(az.uniform(-1, 1), az.uniform(-1, 1), az.uniform(.05, .6), az.uniform(.008, .025), az.random(), az.random()) for _ in range(5000)]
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
        self.u1i(self.nivel, max(5, nivel // 10) if self.pausa else nivel)
        self.u1f(self.t, self.n * 0.016)
        self.rect(-1.0, -1.0, 1.0, 1.0)
        if self.objetos and not self.pausa:  # cada uno es una llamada de dibujo: cargan la CPU como un juego
            self.usar(0)
            s = self.n * 0.016
            for x, y, v, r, c, d in self.cosas[:self.objetos]:
                px, py = (x + v * s + 1) % 2 - 1, (y + v * s * (d - 0.5) + 1) % 2 - 1
                self.color(c, d, 1 - c)
                self.rect(px, py, px + r, py + r * 1.6)
            self.color(1.0, 1.0, 1.0)
            self.usar(self.prog)
        if self.pausa:
            self.menu()
        if self.rotulo_img:
            w, h, datos = self.rotulo_img
            self.usar(0)
            self.pos(max(0, (self.tam[0] - w) // 2), max(0, self.tam[1] - h - 8))
            self.pixeles(w, h, 0x1908, 0x1401, datos)
            self.usar(self.prog)
        self.pg.display.flip()  # sin glFinish: si la CPU espera cada fotograma, la gráfica no sube de reloj

    OPCIONES = ("Continuar", "Ajustes", "Guardar partida", "Salir")

    def menu(self):
        if not self.menu_img:
            self.pg.font.init()
            letra = self.pg.font.Font(None, max(24, self.tam[1] // 14))
            for elegida in (False, True):
                fila = []
                for t in self.OPCIONES:
                    img = letra.render(f"   {t}   ", True, (42, 38, 33) if elegida else (243, 236, 222), (233, 150, 122) if elegida else (42, 38, 33))
                    fila.append((img.get_width(), img.get_height(), self.pg.image.tobytes(img, "RGBA", True)))
                self.menu_img.append(fila)
        self.usar(0)
        for i in range(len(self.OPCIONES)):
            w, h, datos = self.menu_img[i == self.opcion][i]
            self.pos(max(0, (self.tam[0] - w) // 2), max(0, self.tam[1] // 2 + h * (1 - i)))
            self.pixeles(w, h, 0x1908, 0x1401, datos)
        self.usar(self.prog)

    def salir(self):
        """¿Hay que cerrar? En modo juego B no cierra (puede venir del panel): Start abre la pausa y allí está «Salir»."""
        pg = self.pg
        for e in pg.event.get():
            if e.type == pg.QUIT or (e.type == pg.KEYDOWN and e.key == pg.K_ESCAPE):
                return True
            if e.type in (pg.JOYBUTTONDOWN, pg.JOYHATMOTION):
                self.entradas += 1  # solo se cuentan, para saber si el juego recibe el mando
            if not self.juego:
                if e.type == pg.JOYBUTTONDOWN and e.button == 1:
                    return True
                continue
            if e.type == pg.JOYBUTTONDOWN and e.button == 7:
                self.pausa, self.opcion = not self.pausa, 0
            elif self.pausa and e.type == pg.JOYHATMOTION and e.value[1]:
                self.opcion = (self.opcion - e.value[1]) % len(self.OPCIONES)
            elif self.pausa and e.type == pg.JOYBUTTONDOWN and e.button == 1:
                self.pausa = False
            elif self.pausa and e.type == pg.JOYBUTTONDOWN and e.button == 0:
                if self.OPCIONES[self.opcion] == "Salir":
                    return True
                if self.OPCIONES[self.opcion] == "Guardar partida" and getattr(self, "ambiente", None):
                    self.ambiente.guardar()
                self.pausa = False
        return False


def escalon(escena, sensores, e, calentar, procesos, paso=1, total=1):
    escena.memoria(e["mem"])
    escena.objetos, escena.pausa = e.get("objetos", 0), e.get("pausa", False)
    amb = getattr(escena, "ambiente", None)
    if amb:
        amb.momento(e["fase"])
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
        nivel = max(5, min(320, round(e["nivel"] * escena.factor)))
        escena.cuadro(min(320, nivel * 3) if pico else nivel)
        if amb:  # disco, texturas, CPU por fotograma, tirones y guardados
            amb.cuadro(escena, time.perf_counter(), max(0.0, time.perf_counter() - antes), escena.pausa)
        if e.get("fps"):  # un juego no corre sin límite
            time.sleep(max(0.0, 1 / e["fps"] - (time.perf_counter() - antes)))
        ahora = time.perf_counter()
        dura, antes = (ahora - antes) * 1000, ahora
        if ahora >= siguiente:
            siguiente = ahora + 0.25
            progreso = _leer(f"{SALIDA}/progreso.json")
            texto = rotulo_texto(json.loads(progreso) if progreso else None, time.time(), paso, total)
            if escena.juego:
                texto = f"{e['fase']} · momento {paso} de {total} · Start: pausa"
            escena.rotulo(texto)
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
                fps = round(cuenta / (ahora - vivo), 1)
                json.dump({"t": time.time(), "fps": fps, "fase": e["fase"], "pausa": escena.pausa, "entradas": escena.entradas, "factor": round(escena.factor, 2)}, f)
            if escena.adaptar and not escena.pausa and e["fase"] != "carga":
                escena.factor = ajustar(escena.factor, fps, e["fps"], sensores.leer().get("gpu"))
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
    ap.add_argument("modo", nargs="?", default="rampa", choices=("rampa", "fija", "escenas", "juego"))
    ap.add_argument("--segundos", type=float, default=12)
    ap.add_argument("--nivel", type=int, default=90)
    ap.add_argument("--memoria", type=int, default=512)
    ap.add_argument("--minutos", type=float, default=10, help="fija: se cierra solo")
    ap.add_argument("--prueba", action="store_true")
    ap.add_argument("--tipo", choices=tuple(TIPOS), default="medio", help="juego: bajo, medio o alto")
    ap.add_argument("--semilla", type=int, help="juego: misma semilla, misma partida (sin ella, una al azar)")
    ap.add_argument("--adaptar", action="store_true", help="juego: ajusta la gráfica para sostener los FPS")
    ap.add_argument("--sin-ambiente", action="store_true", help="juego: solo dibujar (sin disco, red, sonido, guardados ni tirones)")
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
    elif a.modo == "juego":
        escena.juego, escena.adaptar = True, a.adaptar
        if a.semilla is None:
            a.semilla = random.randrange(1, 100000)
        print(f"partida: tipo {a.tipo}, semilla {a.semilla}", flush=True)
        if not a.sin_ambiente:
            escena.ambiente = Ambiente(a.tipo, a.semilla, SALIDA, pygame, archivo_mb=8 if a.prueba else None)
        pasos = guion(a.tipo, a.minutos, a.semilla)
        if a.prueba:  # uno de cada momento, muy corto
            vistos = {}
            for x in guion(a.tipo, 20, a.semilla):
                vistos.setdefault(x["fase"], {**x, "segundos": 1})
            pasos = list(vistos.values())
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
                json.dump({"pantalla": escena.tam, "parado": motivo, **({"tipo": a.tipo, "semilla": a.semilla} if a.modo == "juego" else {}),
                           **({"ambiente": escena.ambiente.cuentas()} if getattr(escena, "ambiente", None) else {}), "escalones": res}, f, ensure_ascii=False, indent=1)
            print(f"{r['fase']:12} nivel {r['nivel']:3} mem {r['mem']:4} cpu {r['cpu']} → {r['fps']:6} FPS (1 %: {r['fps_1']}) · gpu {r.get('gpu', '-')}% "
                  f"{r.get('mhz', '-')} MHz {r.get('watts', '-')} W · {r.get('temp_gpu', '-')}/{r.get('temp_cpu', '-')} °C · {r.get('vent_rpm', '-')} rpm", flush=True)
            if motivo:
                print("parado:", motivo)
                break
    finally:
        for p in procesos + extra:
            p.terminate()
        if getattr(escena, "ambiente", None):
            escena.ambiente.cerrar()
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
