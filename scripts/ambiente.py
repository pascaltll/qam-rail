"""Lo que un juego hace además de dibujar, para el modo «juego» de carga.py (todo inventado, nada de ningún juego real):
leer disco (texturas y niveles), subir texturas a la gráfica, red, sonido, guardados, trabajo de CPU en cada fotograma
(física, IA) y tirones puntuales (como compilar un sombreador).

Qué toca y qué no:
 - Disco: un archivo propio en ~/qam-tirones/tmp-juego/ (se borra al salir). Lee a ráfagas y se le quita de la caché.
 - Red: solo el bucle local (127.0.0.1): carga CPU y llamadas al sistema, pero no pasa por el wifi. No es tráfico real.
 - Sonido: mezcla varias voces con volumen 0, así que no suena nada pero la tubería de audio trabaja.
 - Los guardados son archivos pequeños en la misma carpeta.
Lo puro (tasas, tirones) está probado en tests/py/test_ambiente.py."""
import multiprocessing, os, random, shutil, signal, socket, threading, time

# Por tipo de juego. disco/red/subida en MB/s o KB/s medios (se multiplican por el momento); cpu_ms = trabajo por fotograma;
# tiron = cada cuántos segundos hay un fotograma largo (y su duración en ms); voces = sonidos a la vez; guardado = MB.
REAL = {
    "bajo":  {"disco": 4,   "red": 8,   "subida": 4,   "cpu_ms": 1.0, "tiron": (150, (40, 90)),   "voces": 4,  "guardado": 2,  "archivo": 128},
    "medio": {"disco": 35,  "red": 40,  "subida": 25,  "cpu_ms": 3.0, "tiron": (60, (60, 150)),   "voces": 12, "guardado": 16, "archivo": 256},
    "alto":  {"disco": 110, "red": 120, "subida": 70,  "cpu_ms": 5.5, "tiron": (30, (90, 260)),   "voces": 24, "guardado": 48, "archivo": 512},
}
# Cuánto de cada cosa en cada momento (disco, red, subida de texturas, CPU por fotograma)
MOMENTO = {
    "explorar": (1.0, 1.0, 1.0, 0.8), "combate": (0.4, 1.8, 0.5, 1.3), "ciudad": (2.0, 1.2, 1.5, 1.1),
    "carga": (4.0, 0.6, 4.0, 0.6), "pausa": (0.1, 0.4, 0.0, 0.1), "fija": (1.0, 1.0, 1.0, 1.0),
}
AUTOGUARDADO = 90  # segundos entre guardados automáticos


# ---------------- puro ----------------
def tasas(tipo, momento):
    """→ dict con MB/s de disco, KB/s de red, MB/s de subida de texturas y ms de CPU por fotograma."""
    r, m = REAL[tipo], MOMENTO.get(momento, MOMENTO["fija"])
    return {"disco": r["disco"] * m[0], "red": r["red"] * m[1], "subida": r["subida"] * m[2], "cpu_ms": r["cpu_ms"] * m[3]}


def proximo_tiron(az, tipo, ahora):
    """→ (cuándo, cuánto dura en ms). Cada tirón llega entre el 50 % y el 150 % del intervalo medio."""
    cada, (lo, hi) = REAL[tipo]["tiron"]
    return ahora + cada * az.uniform(0.5, 1.5), az.uniform(lo, hi)


def paquetes(deuda, az):
    """Un juego en línea manda paquetes sueltos de 200–1400 bytes, no un flujo continuo.
    deuda = bytes pendientes de enviar → (bytes a enviar ahora, lo que queda pendiente)."""
    enviar = 0
    while True:
        n = az.randint(200, 1400)
        if deuda - enviar < n:
            return enviar, deuda - enviar
        enviar += n


# ---------------- procesos auxiliares ----------------
def _sin_manejadores():
    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, signal.SIG_DFL)


def _disco(ruta, tasa, cuenta, mb):
    """Lee trozos al azar del archivo a la tasa pedida (MB/s en `tasa`). Lo saca de la caché para que sea lectura de verdad."""
    _sin_manejadores()
    az = random.Random(os.getpid())
    fd = os.open(ruta, os.O_RDONLY)
    tam = os.fstat(fd).st_size
    desde = time.perf_counter()
    leido = 0
    while True:
        t = tasa.value
        if t <= 0.05:
            time.sleep(0.2)
            desde, leido = time.perf_counter(), 0
            continue
        trozo = az.choice((1, 2, 4, 8)) << 20
        os.pread(fd, trozo, az.randrange(0, max(1, tam - trozo)))
        os.posix_fadvise(fd, 0, 0, os.POSIX_FADV_DONTNEED)
        leido += trozo
        cuenta.value += trozo
        espera = leido / (t * 1048576) - (time.perf_counter() - desde)
        if espera > 0:
            time.sleep(min(espera, 1.0))
        if time.perf_counter() - desde > 5:
            desde, leido = time.perf_counter(), 0


def _red(tasa, cuenta):
    """Un cliente y un servidor en el bucle local; el cliente manda paquetes sueltos a la tasa pedida (KB/s)."""
    _sin_manejadores()
    az = random.Random(os.getpid())
    srv = socket.socket()
    srv.bind(("127.0.0.1", 0))
    srv.listen(1)
    cli = socket.create_connection(srv.getsockname())
    con, _ = srv.accept()

    def leer():
        while con.recv(65536):
            pass
    threading.Thread(target=leer, daemon=True).start()
    cli.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
    paso, deuda = 0.02, 0.0  # 50 veces por segundo, como el ritmo de un servidor de juego
    while True:
        k = tasa.value
        if k > 0.1:
            n, deuda = paquetes(deuda + k * 1024 * paso, az)
            if n:
                cli.sendall(os.urandom(n))
                cuenta.value += n
        else:
            deuda = 0.0
        time.sleep(paso)


class Ambiente:
    def __init__(self, tipo, semilla, carpeta, pygame=None, sonido=True, archivo_mb=None):
        self.tipo, self.az = tipo, random.Random(semilla * 7 + 1)
        self.carpeta = os.path.join(carpeta, "tmp-juego")
        os.makedirs(self.carpeta, exist_ok=True)
        self.tasa = {k: multiprocessing.Value("d", 0.0) for k in ("disco", "red")}
        self.leido, self.enviado = multiprocessing.Value("q", 0), multiprocessing.Value("q", 0)
        self.cpu_ms, self.subida, self.momento_ = 0.0, 0.0, "fija"
        self.cuentas_ = {"tirones": 0, "tiron_ms": 0.0, "subidas_mb": 0.0, "guardados": 0, "guardado_mb": 0.0, "voces": 0, "sonido": "no"}
        self.debe_subir, self.cuando_tiron, self.dura_tiron = 0.0, 0.0, 0.0
        self.proximo_guardado = time.perf_counter() + AUTOGUARDADO * self.az.uniform(0.5, 1.0)
        self.hijos, self.archivo = [], os.path.join(self.carpeta, "datos.bin")
        self.disco_ok = self._crear_archivo(archivo_mb or REAL[tipo]["archivo"])
        if self.disco_ok:
            self.hijos.append(multiprocessing.Process(target=_disco, args=(self.archivo, self.tasa["disco"], self.leido, 0), daemon=True))
        self.hijos.append(multiprocessing.Process(target=_red, args=(self.tasa["red"], self.enviado), daemon=True))
        for p in self.hijos:
            p.start()
        self.voces = self._sonido(pygame) if sonido and pygame else []
        self.cuando_tiron, self.dura_tiron = proximo_tiron(self.az, tipo, time.perf_counter())

    def _crear_archivo(self, mb):
        """Un archivo de datos para leer; si no hay sitio de sobra, se queda sin lectura de disco (y se dice)."""
        if shutil.disk_usage(self.carpeta).free < (mb + 2048) << 20:
            return False
        trozo = os.urandom(1 << 20)  # no se comprime ni se deduplica
        with open(self.archivo, "wb") as f:
            for _ in range(mb):
                f.write(trozo)
            f.flush()
            os.fsync(f.fileno())
        return True

    def _sonido(self, pygame):
        """Voces en bucle con volumen 0: la mezcla y la salida de audio trabajan, pero no suena nada."""
        try:
            import numpy as np
            pygame.mixer.init(44100, -16, 2, 512)
            n = REAL[self.tipo]["voces"]
            pygame.mixer.set_num_channels(n)
            voces = []
            for i in range(n):
                onda = (np.sin(np.arange(44100 * 2) * 2 * np.pi * (110 + 37 * i) / 44100) * 3000).astype("int16")
                snd = pygame.mixer.Sound(buffer=np.column_stack([onda, onda]).tobytes())
                snd.set_volume(0.0)
                snd.play(loops=-1)
                voces.append(snd)
            self.cuentas_.update({"voces": n, "sonido": "mezcla en silencio"})
            return voces
        except Exception as e:  # sin dispositivo de audio, o sin numpy
            self.cuentas_["sonido"] = f"no disponible ({type(e).__name__})"
            return []

    def momento(self, fase):
        """Al empezar cada momento: nuevas tasas de disco, red, subida de texturas y CPU."""
        t = tasas(self.tipo, fase)
        self.momento_ = fase
        self.tasa["disco"].value = t["disco"] if self.disco_ok else 0.0
        self.tasa["red"].value = t["red"]
        self.subida, self.cpu_ms = t["subida"], t["cpu_ms"]

    def cuadro(self, escena, ahora, dt, pausa):
        """Una vez por fotograma: trabajo de CPU, subida de texturas, tirón y guardado si toca. dt = segundos del fotograma anterior."""
        if self.cpu_ms and not pausa:
            fin = time.perf_counter() + self.cpu_ms * self.az.uniform(0.7, 1.3) / 1000
            while time.perf_counter() < fin:
                pass
        self.debe_subir += self.subida * dt
        while self.debe_subir >= 16 and escena.texturas:  # una textura de 16 MB
            self.debe_subir -= 16
            escena.bind(0x0DE1, escena.texturas[self.az.randrange(len(escena.texturas))])
            escena.imagen(0x0DE1, 0, 0x8058, 2048, 2048, 0, 0x1908, 0x1401, escena.datos)
            self.cuentas_["subidas_mb"] += 16
        if ahora >= self.cuando_tiron:
            fin = time.perf_counter() + self.dura_tiron / 1000
            while time.perf_counter() < fin:
                pass
            self.cuentas_["tirones"] += 1
            self.cuentas_["tiron_ms"] += self.dura_tiron
            self.cuando_tiron, self.dura_tiron = proximo_tiron(self.az, self.tipo, ahora)
        if ahora >= self.proximo_guardado:
            self.guardar()
            self.proximo_guardado = ahora + AUTOGUARDADO * self.az.uniform(0.7, 1.3)

    def guardar(self):
        """Guardado de partida: escribe y fuerza a disco (fsync), como hace un juego."""
        mb = REAL[self.tipo]["guardado"]
        ruta = os.path.join(self.carpeta, "partida.sav")
        with open(ruta, "wb") as f:
            f.write(os.urandom(mb << 20))
            f.flush()
            os.fsync(f.fileno())
        os.remove(ruta)
        self.cuentas_["guardados"] += 1
        self.cuentas_["guardado_mb"] += mb

    def cuentas(self):
        return {**self.cuentas_, "leido_mb": round(self.leido.value / 1048576), "red_mb": round(self.enviado.value / 1048576, 1),
                "tiron_ms": round(self.cuentas_["tiron_ms"]), "disco": "sí" if self.disco_ok else "sin sitio: no se lee"}

    def cerrar(self):
        for p in self.hijos:
            p.terminate()
        shutil.rmtree(self.carpeta, ignore_errors=True)
