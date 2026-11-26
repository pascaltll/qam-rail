"""Autoprueba del navegador (dev.73): con Firefox (o Edge) delante, abre una página de prueba y comprueba, por el MISMO camino que usa el dedo y el
teclado de QAM, que lo importante sigue funcionando: tocar, volver a tocar el mismo botón, desplazar (y que lo haga bajo el dedo y no bajo el
puntero), la inercia, el sentido del desplazamiento, escribir con el teclado y abrir/cambiar/cerrar pestañas. La página avisa al servidor de
CADA evento que recibe, así que además de «funciona» se mide cuánto tarda. Sirve para ver de golpe qué rompió una actualización."""
from __future__ import annotations

import asyncio
import re
import json
import time
import urllib.parse

import qam_pad as q
import qam_selftest_page as pg
PAGE = pg.PAGE

class Probe:
    """Servidor mínimo en 127.0.0.1: sirve la página y apunta cada evento que ella le manda."""

    def __init__(self):
        self.events: list = []
        self.hits: list = []   # TODAS las peticiones (también la de la página): distingue «el navegador no pidió nada» de «la página no mandó eventos»
        self.cmd = {"n": 0, "scene": "base"}   # qué escena debe mostrar la página (la página lo consulta cada 150 ms)
        self._media = {"/v.webm": ("video/webm", None), "/a.wav": ("audio/wav", None)}
        self.server = None
        self.port = 0

    async def start(self) -> None:
        self.server = await asyncio.start_server(self._handle, "127.0.0.1", 0)
        self.port = self.server.sockets[0].getsockname()[1]

    async def stop(self) -> None:
        if self.server:
            self.server.close()
            try:
                await self.server.wait_closed()
            except Exception:  # noqa: BLE001
                pass
            self.server = None

    def _body(self, path: str):
        if path == "/":
            return "text/html; charset=utf-8", pg.PAGE.encode("utf-8")
        if path == "/blank":
            return "text/html; charset=utf-8", pg.BLANK.encode("utf-8")
        if path in self._media:
            typ, data = self._media[path]
            if data is None:
                data = pg.video_bytes() if path == "/v.webm" else pg.audio_bytes()
                self._media[path] = (typ, data)
            return typ, data
        return None

    async def _handle(self, r, w) -> None:
        try:
            line = (await asyncio.wait_for(r.readline(), 5)).decode("latin-1")
            rng = None
            while True:   # cabeceras (el vídeo y el audio piden «Range»: sin él el navegador no deja saltar a otro punto)
                h = await asyncio.wait_for(r.readline(), 5)
                if h in (b"\r\n", b"\n", b""):
                    break
                if h.lower().startswith(b"range:"):
                    m = re.search(rb"bytes=(\d*)-(\d*)", h)
                    if m:
                        rng = (m.group(1), m.group(2))
            path = line.split(" ")[1] if line.count(" ") >= 2 else "/"
            u = urllib.parse.urlparse(path)
            self.hits.append(u.path)
            if u.path == "/ev":
                qs = urllib.parse.parse_qs(u.query)
                try:
                    d = json.loads((qs.get("d") or ["{}"])[0])
                except ValueError:
                    d = {}
                self.events.append({"t": time.monotonic(), "k": (qs.get("k") or [""])[0], "d": d})
                w.write(b"HTTP/1.1 204 No Content\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n")
            elif u.path == "/cmd":
                body = json.dumps(self.cmd).encode()
                w.write(b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nContent-Length: " + str(len(body)).encode() + b"\r\nConnection: close\r\n\r\n" + body)
            else:
                got = self._body(u.path)
                if got is None:
                    w.write(b"HTTP/1.1 204 No Content\r\nConnection: close\r\n\r\n")
                else:
                    typ, data = got
                    total = len(data)
                    status, extra = b"200 OK", b""
                    if rng and (rng[0] or rng[1]):
                        a0 = int(rng[0]) if rng[0] else max(0, total - int(rng[1]))
                        b0 = min(int(rng[1]), total - 1) if (rng[0] and rng[1]) else total - 1
                        if a0 <= b0:
                            data = data[a0:b0 + 1]
                            status, extra = b"206 Partial Content", f"Content-Range: bytes {a0}-{b0}/{total}\r\n".encode()
                    w.write(b"HTTP/1.1 " + status + b"\r\nContent-Type: " + typ.encode() + b"\r\nAccept-Ranges: bytes\r\nCache-Control: no-store\r\n" + extra
                            + b"Content-Length: " + str(len(data)).encode() + b"\r\nConnection: close\r\n\r\n" + data)
            await w.drain()
        except Exception:  # noqa: BLE001
            pass
        finally:
            try:
                w.close()
            except Exception:  # noqa: BLE001
                pass

    def mark(self) -> int:
        return len(self.events)

    def since(self, i: int, kind: str | None = None) -> list:
        return [e for e in self.events[i:] if kind is None or e["k"] == kind]

    async def wait(self, i: int, kind: str, pred=None, timeout: float = 1.0):
        """Primer evento de `kind` desde `i` que cumpla `pred`, o None al pasar `timeout`."""
        end = time.monotonic() + timeout
        while True:
            for e in self.events[i:]:
                if e["k"] == kind and (pred is None or pred(e["d"])):
                    return e
            if time.monotonic() >= end:
                return None
            await asyncio.sleep(0.02)


def gamepad_result(evs: list) -> tuple:
    """Eventos «gp» de la página → (bien, detalle). Bien = el navegador vio un mando Y le llegó alguna pulsación o un stick."""
    if any(d.get("api") is False for d in evs):
        return False, "el navegador no tiene navigator.getGamepads"
    if not evs:
        return False, "el navegador no vio ningún mando (o no se pulsó nada en 12 s)"
    pulsados = sorted({b for d in evs for b in d.get("p", [])})
    ejes = sorted({a for d in evs for a in d.get("ax", [])})
    d = evs[-1]
    que = (f"«{d.get('id', '?')}», {'mapeo standard' if d.get('map') == 'standard' else 'sin mapeo estándar'}, "
           f"{d.get('b', 0)} botones y {d.get('a', 0)} ejes")
    if not pulsados and not ejes:
        return False, que + ": aparece, pero no llegó ninguna pulsación"
    usado = (["pulsados: " + " ".join(map(str, pulsados))] if pulsados else []) + (["ejes movidos: " + " ".join(map(str, ejes))] if ejes else [])
    return True, que + " · " + "; ".join(usado)


class Finger:
    """Lo que manda el núcleo para un dedo en la ranura 0: NO repite una coordenada igual a la última de la ranura (dev.71)."""

    def __init__(self):
        self.last = [None, None]
        self.tid = 100

    def _pos(self, x: int, y: int) -> list:
        ev = []
        if x != self.last[0]:
            ev.append((q.EV_ABS, q.ABS_MT_POSITION_X, int(x)))
        if y != self.last[1]:
            ev.append((q.EV_ABS, q.ABS_MT_POSITION_Y, int(y)))
        self.last = [int(x), int(y)]
        return ev

    def down(self, x: int, y: int) -> list:
        self.tid += 1
        return [(q.EV_ABS, q.ABS_MT_SLOT, 0), (q.EV_ABS, q.ABS_MT_TRACKING_ID, self.tid), *self._pos(x, y), (q.EV_SYN, 0, 0)]

    def move(self, x: int, y: int) -> list:
        return [*self._pos(x, y), (q.EV_SYN, 0, 0)]

    @staticmethod
    def up() -> list:
        return [(q.EV_ABS, q.ABS_MT_TRACKING_ID, -1), (q.EV_SYN, 0, 0)]


class Hands:
    """Dos dedos (ranuras 0 y 1) para el zoom y el desplazamiento con dos dedos."""

    def __init__(self):
        self.last = [[None, None], [None, None]]
        self.tid = 200

    def _slot(self, n: int, x: int, y: int, new: bool) -> list:
        ev = [(q.EV_ABS, q.ABS_MT_SLOT, n)]
        if new:
            self.tid += 1
            ev.append((q.EV_ABS, q.ABS_MT_TRACKING_ID, self.tid))
        if new or x != self.last[n][0]:
            ev.append((q.EV_ABS, q.ABS_MT_POSITION_X, int(x)))
        if new or y != self.last[n][1]:
            ev.append((q.EV_ABS, q.ABS_MT_POSITION_Y, int(y)))
        self.last[n] = [int(x), int(y)]
        return ev

    def down(self, a: tuple, b: tuple) -> list:
        return [*self._slot(0, *a, True), *self._slot(1, *b, True), (q.EV_SYN, 0, 0)]

    def move(self, a: tuple, b: tuple) -> list:
        return [*self._slot(0, *a, False), *self._slot(1, *b, False), (q.EV_SYN, 0, 0)]

    @staticmethod
    def up() -> list:
        return [(q.EV_ABS, q.ABS_MT_SLOT, 0), (q.EV_ABS, q.ABS_MT_TRACKING_ID, -1), (q.EV_ABS, q.ABS_MT_SLOT, 1), (q.EV_ABS, q.ABS_MT_TRACKING_ID, -1), (q.EV_SYN, 0, 0)]


def fit_axis(p1: float, p2: float, c1: float, c2: float):
    """Correspondencia lineal pantalla → cliente de la página con dos puntos: (escala, desplazamiento) o None si no hay recorrido."""
    if abs(c2 - c1) < 1e-6 or abs(p2 - p1) < 1e-6:
        return None
    a = (p2 - p1) / (c2 - c1)   # px de pantalla por px CSS
    return a, p1 - c1 * a


class SelfTest:
    def __init__(self, runner, keys, typ, log=None, title=None, opener=None, setmode=None, setfs=None, act=None):
        """`runner`: el PadRunner en marcha (con su X). `keys(key, mods)` y `typ(text)`: el teclado de QAM (async, devuelven bool)."""
        self.r, self.keys, self.typ = runner, keys, typ
        self.log = log or (lambda *_, **__: None)
        self.title = title or (lambda: "")   # título de la ventana del navegador (para el diagnóstico)
        self.setfs_cb = setfs
        self.act = act                       # async act(nombre): pide a la interfaz abrir/cerrar el QAM o el teclado grande (sirve para cerrar lo que se abra por fuera)
        self.mod_ok = False                  # «atajos con Ctrl» encontró un modo que funciona: la matriz ya no repite los de Ctrl
        self.interf = 0                      # veces que el teclado o el panel se abrieron durante la prueba (alguien tocó la pantalla)
        self.setmode = setmode               # setmode(mod=None, ch=None, save=False): cambia/guarda cómo se aplican Ctrl/Mayús en el teclado de QAM
        self.modo = {"mod": "keys", "ch": "levels"}   # último modo aplicado (lo mantiene _sm)
        self.opener = opener                 # abre una URL en el navegador por el sistema (xdg-open): no depende de la barra de direcciones
        self.opened = False                  # abrimos una pestaña para la prueba: al acabar se cierra
        self.probe = Probe()
        self.steps: list = []
        self.finger = Finger()
        self.hands = Hands()
        self.ts = None
        self.ax = self.ay = None   # (escala, desplazamiento) pantalla ← cliente
        self.rects: dict = {}
        self.phase = ""
        self.fs_failed = False   # alguna prueba de pantalla completa falló: se hace el experimento

    # ---- ayudas
    def res(self, name: str, ok, detail: str = "", ms=None) -> bool:
        self.steps.append({"name": name, "ok": ok, "detail": detail, "ms": None if ms is None else round(ms)})
        self.log("autoprueba", name=name, ok=ok, detalle=detail, ms=ms)
        return bool(ok)

    def half(self, id_: str) -> int:
        """Medio recorrido (px de pantalla) que se puede arrastrar sin salirse del elemento: 80 % de su semialtura."""
        return max(30, round(self.rects[id_][3] * self.ay[0] / 2 * 0.8))

    def scr(self, id_: str, fx: float = 0.5, fy: float = 0.5) -> tuple:
        """Punto de pantalla (px) dentro del elemento `id_` de la página (fx, fy en 0..1)."""
        x, y, w, h = self.rects[id_]
        return (round(self.ax[1] + (x + w * fx) * self.ax[0]), round(self.ay[1] + (y + h * fy) * self.ay[0]))

    async def feed(self, evs: list) -> None:
        self.r._touch_feed(self.ts, evs, time.monotonic())

    async def _libre(self) -> None:
        """Con el teclado grande o el panel abiertos el táctil está en pausa y los toques de la prueba no llegan: si se abrieron por fuera (alguien tocó
        la pantalla durante la prueba), se cierran antes de seguir y se anota."""
        if self.act is None or self.r.touch_fn() is not None:
            return
        self.interf += 1
        for nombre in ("kb_close", "qam_close"):
            try:
                await self.act(nombre)
            except Exception:  # noqa: BLE001
                return
            for _ in range(10):
                await asyncio.sleep(0.15)
                if self.r.touch_fn() is not None:
                    return

    async def tap(self, x: int, y: int, hold: float = 0.07) -> float:
        await self._libre()
        await self.feed(self.finger.down(x, y))
        await asyncio.sleep(hold)
        t = time.monotonic()
        await self.feed(self.finger.up())
        return t

    async def drag(self, x0: int, y0: int, x1: int, y1: int, dur: float = 0.35, release: bool = True) -> None:
        await self._libre()
        await self.feed(self.finger.down(x0, y0))
        n = max(4, int(dur / 0.016))
        for i in range(1, n + 1):
            await asyncio.sleep(dur / n)
            await self.feed(self.finger.move(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)))
        if release:
            await self.feed(self.finger.up())

    async def drag2(self, a0: tuple, b0: tuple, a1: tuple, b1: tuple, dur: float = 0.6) -> None:
        """Dos dedos que van de (a0, b0) a (a1, b1) a la vez."""
        await self._libre()
        await self.feed(self.hands.down(a0, b0))
        n = max(5, int(dur / 0.016))
        for i in range(1, n + 1):
            await asyncio.sleep(dur / n)
            f = i / n
            await self.feed(self.hands.move((round(a0[0] + (a1[0] - a0[0]) * f), round(a0[1] + (a1[1] - a0[1]) * f)),
                                            (round(b0[0] + (b1[0] - b0[0]) * f), round(b0[1] + (b1[1] - b0[1]) * f))))
        await self.feed(self.hands.up())

    async def tap_drag(self, x0: int, y0: int, x1: int, y1: int, dur: float = 0.5) -> None:
        """«Toca y arrastra enseguida» (el gesto de arrastrar de verdad: controles deslizantes, seleccionar): un toque y, sin esperar, otro dedo que se mueve."""
        await self.tap(x0, y0, 0.05)
        await asyncio.sleep(0.12)
        await self.drag(x0, y0, x1, y1, dur)

    async def top(self, id_: str) -> int:
        """scrollTop actual de una caja (la página lo manda cada 250 ms y al desplazarse)."""
        await asyncio.sleep(0.3)
        for e in reversed(self.probe.events):
            if e["k"] in ("pos", "scroll") and e["d"].get("id") == id_:
                return int(e["d"].get("top", 0))
        return 0

    # ---- pasos
    async def run(self) -> dict:
        t_all = time.monotonic()
        W, H = self.r._x.screen_size()
        self.W, self.H = W, H
        self.ts = q.TouchScroll((0, W), (0, H), (W, H))
        self.ts.full = self.ts.force_full = True
        self.ts.tr = self.r._tr
        self.r._ts["selftest"] = self.ts
        # «Tocar un texto abre el teclado grande» (si el usuario lo tiene activado) abriría el teclado de verdad con cada toque en un campo de la página
        # y pondría el táctil en pausa: durante la prueba se apaga (solo `s_texto_teclado` lo fuerza para medirlo y capturar el aviso)
        touch_orig = self.r.touch_fn
        self.r.touch_fn = lambda: (lambda c: None if c is None else dict(c, text=False))(touch_orig())
        await self.probe.start()
        try:
            if await self.s_cargar(W, H) and await self.s_calibrar(W, H):
                for step in (self.s_clic, self.s_mismo_sitio, self.s_scroll, self.s_suavidad, self.s_inercia, self.s_texto, self.s_texto_teclado, self.s_teclado, self.s_select, self.s_popups, self.s_video, self.s_audio,
                             self.s_menus, self.s_pagina, self.s_pantalla_navegador, self.s_experimentos, self.s_mando, self.s_pestanas):
                    try:
                        await step()
                    except Exception as e:  # noqa: BLE001 - un paso roto no debe parar los demás
                        self.res(step.__name__[2:], False, f"error: {e!r}"[:120])
        finally:
            try:
                if self.opened:
                    await self.keys("w", ["ctrl"])   # cierra la pestaña de la prueba: queda el navegador como estaba
                    await asyncio.sleep(0.3)
            except Exception:  # noqa: BLE001
                pass
            self.r.touch_fn = touch_orig
            try:
                self.r._ts.pop("selftest", None)
                self.r._pend_run(time.monotonic(), force=True)
            except Exception:  # noqa: BLE001
                pass
            await self.probe.stop()
        if self.interf:
            self.res("interferencias", False, f"el teclado grande o el panel se abrieron {self.interf} vez/veces durante la prueba (¿se tocó la pantalla?); se cerraron solos, pero los pasos de ese momento pueden haber fallado por eso")
        bad = [s for s in self.steps if s["ok"] is False]
        return {"ok": not bad and bool(self.steps), "steps": self.steps, "secs": round(time.monotonic() - t_all), "eventos": len(self.probe.events)}

    async def s_cargar(self, W: int, H: int) -> bool:
        """Abre la página de prueba en una pestaña NUEVA (no toca la página que tuvieras) y espera a que avise."""
        t0 = time.monotonic()
        i = self.probe.mark()
        url = f"http://127.0.0.1:{self.probe.port}/"
        tit0 = (self.title() or "").strip()
        if re.search(r"restore session|restaurar sesi|session restore", tit0, re.I):
            return self.res("cargar página", False, f"el navegador está en la pantalla de restaurar sesión («{tit0[:50]}»): toca «Start New Session» o «Restore Session» y repite")
        how, e, ok = "", None, True
        if self.opener:   # primero sin teclado: el sistema abre la dirección en el navegador (no depende de la barra de direcciones: barras reducidas, extensiones de pestaña nueva…)
            how = "xdg-open"
            try:
                await self.opener(url)
                self.opened = True
            except Exception as ex:  # noqa: BLE001
                self.log(f"xdg-open falló: {str(ex)[:60]}")
            e = await self.probe.wait(i, "ready", timeout=9.0)
        if not e:
            how = "teclado (Ctrl+T)"
            ok = await self.keys("t", ["ctrl"])
            self.opened = True
            await asyncio.sleep(0.8)
            ok = await self.typ(url) and ok
            await asyncio.sleep(0.2)
            ok = await self.keys("Return", []) and ok
            e = await self.probe.wait(i, "ready", timeout=6.0)
        if not e:   # último intento: por la barra de direcciones de la pestaña en la que estemos
            how = "teclado (Ctrl+L)"
            await self.keys("l", ["ctrl"])
            await asyncio.sleep(0.4)
            await self.typ(url)
            await asyncio.sleep(0.2)
            await self.keys("Return", [])
            e = await self.probe.wait(i, "ready", timeout=5.0)
        if not e:
            tit = (self.title() or "").strip()
            det = (f"la página de prueba no cargó en 20 s · el navegador pidió la página {len([h for h in self.probe.hits if h == '/'])} vez/veces y "
                   f"mandó {len(self.probe.events)} evento(s) · título de la ventana: «{tit[:60]}»")
            return self.res("cargar página", False, det if ok else "no se pudo escribir la dirección (el teclado no llegó)")
        self.rects = e["d"]["rects"]
        return self.res("cargar página", True, f"{int(e['d']['iw'])}x{int(e['d']['ih'])} px CSS, escala {e['d']['dpr']} · abierta con {how}", (e["t"] - t0) * 1000)

    async def _calib(self, pts: list):
        """Dos toques en puntos de pantalla conocidos → (escala, desplazamiento) pantalla ← cliente por eje, o un texto con el fallo."""
        got = []
        for (x, y) in pts:
            i = self.probe.mark()
            await self.tap(x, y)
            e = await self.probe.wait(i, "click", timeout=1.5)
            if not e:
                return f"el toque en {x},{y} no llegó a la página"
            got.append((x, y, e["d"]["cx"], e["d"]["cy"]))
            await asyncio.sleep(0.5)   # que no cuente como doble toque
        fx, fy = fit_axis(got[0][0], got[1][0], got[0][2], got[1][2]), fit_axis(got[0][1], got[1][1], got[0][3], got[1][3])
        if not fx or not fy:
            return f"los dos toques cayeron en el mismo punto de la página: {got}"
        return fx, fy

    async def s_calibrar(self, W: int, H: int) -> bool:
        r = await self._calib([(int(W * 0.30), int(H * 0.55)), (int(W * 0.62), int(H * 0.80))])
        if isinstance(r, str):
            return self.res("calibrar toques", False, r)
        self.ax, self.ay = r
        return self.res("calibrar toques", True, f"escala {r[0][0]:.2f}×{r[1][0]:.2f} px pantalla por px CSS")

    async def s_clic(self) -> None:
        x, y = self.scr("b1")
        i = self.probe.mark()
        t = await self.tap(x, y)
        e = await self.probe.wait(i, "click", lambda d: d.get("id") == "b1", 1.0)
        self.res("tocar un botón", bool(e), "llegó el clic" if e else f"no llegó ningún clic al botón (puntero en {x},{y})", None if not e else (e["t"] - t) * 1000)

    async def s_mismo_sitio(self) -> None:
        x, y = self.scr("b2")
        i = self.probe.mark()
        for _ in range(5):
            await self.tap(x, y)
            await asyncio.sleep(0.45)
        n = len([e for e in self.probe.since(i, "click") if e["d"].get("id") == "b2"])
        self.res("tocar 5 veces el mismo botón", n == 5, f"llegaron {n} de 5 clics" + ("" if n == 5 else " (se pierden toques al repetir el mismo sitio)"))

    async def s_scroll(self) -> None:
        for box, otra in (("box1", "box2"), ("box2", "box1")):
            x, y = self.scr(box)
            d = self.half(box)
            a0, b0 = await self.top(box), await self.top(otra)
            t = time.monotonic()
            await self.drag(x, y + d, x, y - d, 0.5)   # dedo hacia arriba: la lista baja
            await asyncio.sleep(1.2)
            a1, b1 = await self.top(box), await self.top(otra)
            self.res(f"desplazar {box} con el dedo", a1 > a0 + 20 and b1 == b0, f"{box}: {a0}→{a1} px; {otra}: {b0}→{b1} px" + ("" if a1 > a0 + 20 else " (no se movió bajo el dedo)") + ("" if b1 == b0 else " (se movió la otra caja)"), (time.monotonic() - t) * 1000)
        x, y = self.scr("box1")
        d = self.half("box1")
        a0 = await self.top("box1")
        await self.drag(x, y - d, x, y + d, 0.5)   # dedo hacia abajo: la lista sube
        await asyncio.sleep(1.2)
        a1 = await self.top("box1")
        self.res("sentido del desplazamiento", a1 < a0 - 20, f"dedo hacia abajo: {a0}→{a1} px" + ("" if a1 < a0 - 20 else " (el sentido está al revés o no se movió)"))

    async def s_suavidad(self) -> None:
        """Mide si el desplazamiento con el dedo es fluido: eventos de scroll por segundo, salto máximo entre dos eventos y parón más largo.
        Solo mide (no cambia nada): sirve para comparar antes/después de afinar los pasos de la rueda."""
        x, y = self.scr("box1")
        d = self.half("box1")
        await self.drag(x, y - d, x, y + d, 0.4)   # vuelve arriba
        await asyncio.sleep(1.5)
        i = self.probe.mark()
        await self.drag(x, y + d, x, y - d, 1.2)   # arrastre lento y constante hacia arriba
        e = await self.probe.wait(i, "smooth", lambda q: q.get("id") == "box1", 3.0)
        if not e:
            self.res("suavidad del desplazamiento", False, "la página no midió el desplazamiento")
            return
        q = e["d"]
        hz = q["n"] * 1000 / max(q["dur"], 1)
        ok = q["max"] <= 80 and q["gap"] <= 250 and q["n"] >= 6
        self.res("suavidad del desplazamiento", ok,
                 f"{q['n']} eventos en {q['dur']} ms ({hz:.0f}/s), recorrió {q['total']} px; salto máximo {q['max']} px, parón máximo {q['gap']} ms"
                 + ("" if ok else " (a saltos: pasos grandes o pocos eventos)"))

    async def s_inercia(self) -> None:
        x, y = self.scr("box2")
        d = self.half("box2")
        await self.drag(x, y - d, x, y + d, 0.4)   # hacia abajo: la lista vuelve arriba y hay recorrido para el latigazo
        await asyncio.sleep(1.5)
        await self.drag(x, y + d, x, y - d, 0.10)   # un latigazo rápido hacia arriba
        t_up = time.monotonic()
        await asyncio.sleep(0.15)
        a1 = await self.top("box2")
        await asyncio.sleep(1.0)
        a2 = await self.top("box2")
        self.res("inercia tras soltar", a2 > a1 + 15, f"al soltar {a1} px, 1 s después {a2} px" + ("" if a2 > a1 + 15 else " (no sigue deslizando)"), (time.monotonic() - t_up) * 1000)

    async def s_texto(self) -> None:
        x, y = self.scr("inp")
        i = self.probe.mark()
        await self.tap(x, y)
        f = await self.probe.wait(i, "focus", timeout=1.0)
        j = self.probe.mark()
        await self.typ("hola")
        e = await self.probe.wait(j, "input", lambda d: d.get("v") == "hola", 1.5)
        self.res("escribir con el teclado de QAM", bool(e), ("escribió «hola»" if e else "no llegó el texto al campo") + ("" if f else " (el toque no dio foco al campo)"))
        await self.s_modificadores()

    async def s_texto_teclado(self) -> None:
        """Tocar un campo de texto con el dedo debe abrir el teclado grande (`kb.combo`); y tocar un botón, no. Se fuerza la opción «Tocar un texto abre el teclado»
        durante la prueba y se captura el aviso en vez de abrir el teclado de verdad. Mide cuánto tarda (el cursor de texto se mira 0,15 · 0,45 · 0,85 s tras el toque)."""
        r = self.r
        orig_ev, orig_touch = r.event, r.touch_fn
        vistos: list = []
        r.event = lambda ev, **d: vistos.append((time.monotonic(), ev))
        r.touch_fn = lambda: dict(orig_touch() or {}, text=True, full=True)
        try:
            await self.scene("base")
            res = {}
            for nombre, id_, espera in (("campo de texto", "inp", True), ("cuadro de texto", "ta", True), ("botón", "b3", False)):
                n0 = len(vistos)
                x, y = self.scr(id_)
                t = await self.tap(x, y)
                await asyncio.sleep(0.5)
                try:
                    cur = r._x.cursor_is_text()[1]   # qué cursor ve X bajo el dedo: sin él no hay forma de saber que es un texto
                except Exception as e:  # noqa: BLE001
                    cur = f"error {e!r}"[:40]
                await asyncio.sleep(1.1)
                hit = next((tt for tt, ev in vistos[n0:] if ev == "kb.combo"), None)
                res[nombre] = (hit is not None, None if hit is None else round((hit - t) * 1000), cur)
            ok = res["campo de texto"][0] and res["cuadro de texto"][0] and not res["botón"][0]
            det = "; ".join(f"{k}: " + (f"abre el teclado a los {v[1]} ms" if v[0] else "no abre") + f" (cursor: {v[2]})" for k, v in res.items())
            if not ok:
                det += " — debería abrirse con los dos campos de texto y no con el botón"
            self.res("tocar un texto abre el teclado grande", ok, det)
        finally:
            r.event, r.touch_fn = orig_ev, orig_touch

    async def _vaciar(self) -> None:
        for _ in range(12):
            await self.keys("BackSpace", [])
        await asyncio.sleep(0.15)

    async def _espera_valor(self, want: str, timeout: float) -> bool:
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            got = next((ev["d"].get("v") for ev in reversed(self.probe.events) if ev["k"] == "input"), None)
            if got == want:
                return True
            await asyncio.sleep(0.05)
        return False

    async def _prueba_ctrl(self) -> bool:
        await self._vaciar()
        await self.typ("zz")
        await asyncio.sleep(0.1)
        await self.keys("a", ["ctrl"])
        await asyncio.sleep(0.1)
        await self.typ("q")
        return await self._espera_valor("q", 1.2)

    async def _prueba_simbolos(self) -> bool:
        await self._vaciar()
        await self.typ("Ab:/_9")
        return await self._espera_valor("Ab:/_9", 1.5)

    async def s_modificadores(self) -> None:
        """Ctrl y Mayús por el teclado de QAM: prueba varias formas de aplicarlos y se queda con la que funciona (queda guardada)."""
        if not self.setmode:
            ok = await self._prueba_ctrl()
            self.res("atajos con Ctrl", ok, "Ctrl+A seleccionó el texto" if ok else "Ctrl+A se escribió como letra: el navegador ignora Ctrl")
            ok2 = await self._prueba_simbolos()
            self.res("mayúsculas y símbolos", ok2, "escribió «Ab:/_9»" if ok2 else "no llegó Mayús/AltGr")
            return
        tried: list = []
        mod = None
        for m in ("keys", "slow", "lock"):
            self._sm(mod=m)
            good = await self._prueba_ctrl()
            tried.append(f"{m}:{'sí' if good else 'no'}")
            if good:
                mod = m
                break
        self.mod_ok = mod is not None
        if mod is None:
            self._sm(mod="keys")
            self.res("atajos con Ctrl", False, "ninguna forma de aplicar Ctrl funcionó (" + ", ".join(tried) + ")")
            self._sm(ch="levels")
        else:
            self.res("atajos con Ctrl", True, f"Ctrl llega con el modo «{mod}»" + (f" (probé: {', '.join(tried)})" if len(tried) > 1 else ""))
        chm = None
        for c in ("levels", "remap"):
            self._sm(ch=c)
            good = await self._prueba_simbolos()
            if good:
                chm = c
                break
        if chm is None:
            self._sm(ch="levels")
            self.res("mayúsculas y símbolos", False, "ni con Mayús ni prestando una tecla llegó «Ab:/_9»")
        else:
            self.res("mayúsculas y símbolos", True, f"escribió «Ab:/_9» con el modo «{chm}»")
        if mod is not None and chm is not None:
            self._sm(save=True)   # se queda para el uso normal
        await self._vaciar()

    # ---- batería de teclado (dev.86): todo lo que se escribe con el teclado de QAM, caso por caso, con lo que salió
    async def _campo(self, id_: str) -> None:
        x, y = self.scr(id_)
        i = self.probe.mark()
        await self.tap(x, y)
        await self.probe.wait(i, "focus", lambda d: d.get("id") == id_, 1.0)
        await asyncio.sleep(0.1)

    def _valor(self, id_: str):
        return next((ev["d"].get("v") for ev in reversed(self.probe.events) if ev["k"] == "input" and ev["d"].get("id", "inp") == id_), "")

    async def _espera(self, id_: str, want: str, timeout: float = 1.5) -> tuple:
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            if self._valor(id_) == want:
                return True, want
            await asyncio.sleep(0.05)
        return self._valor(id_) == want, self._valor(id_)

    async def _limpia(self, id_: str) -> None:
        await self.keys("a", ["ctrl"])
        await self.keys("BackSpace", [])
        for _ in range(3):
            await self.keys("BackSpace", [])
        if self._valor(id_):
            for _ in range(len(self._valor(id_)) + 2):
                await self.keys("BackSpace", [])
        await asyncio.sleep(0.15)

    CASOS = (
        ("minúsculas y dígitos", "inp", "the quick brown fox 0123456789"),
        ("MAYÚSCULAS", "inp", "HOLA Mundo ABC"),
        ("símbolos 1", "inp", "!@#$%^&*()"),
        ("símbolos 2", "inp", "-_=+[]{};:'\",.<>/?\\|`~"),
        ("acentos y ñ", "inp", "áéíóúñüçÁÑ¿¡"),
        ("letras repetidas", "inp", "aaaaaaaaaaaaaaaa lll"),
        ("texto largo (80)", "inp", "Lorem ipsum dolor sit amet, consectetur adipiscing elit 1234567890 sed do eius"),
    )

    async def _bateria(self, completa: bool = True) -> list:
        """Pasa todos los casos y devuelve [(nombre, ok, esperado, obtenido, ms)]. `completa=False`: solo los de texto (para comparar modos)."""
        out = []
        for nombre, campo, texto in self.CASOS:
            await self._campo(campo)
            await self._limpia(campo)
            t = time.monotonic()
            await self.typ(texto)
            ok, got = await self._espera(campo, texto, 2.5)
            out.append((nombre, ok, texto, got, round((time.monotonic() - t) * 1000)))
        if not completa:
            return out

        async def caso(nombre, campo, accion, esperado):
            await self._campo(campo)
            await self._limpia(campo)
            t = time.monotonic()
            await accion()
            ok, got = await self._espera(campo, esperado, 1.5)
            out.append((nombre, ok, esperado, got, round((time.monotonic() - t) * 1000)))

        async def edicion():
            await self.typ("abcd")
            await self.keys("Left", [])
            await self.keys("Left", [])
            await self.typ("X")
            await self.keys("Home", [])
            await self.typ("Y")
            await self.keys("End", [])
            await self.typ("Z")
            await self.keys("BackSpace", [])
            await self.keys("Left", [])
            await self.keys("Delete", [])
        await caso("flechas, Inicio, Fin, Borrar, Supr", "inp", edicion, "YabXc")

        async def enter():
            await self.typ("a")
            await self.keys("Return", [])
            await self.typ("b")
        await caso("Intro en un cuadro de texto", "ta", enter, "a\nb")

        async def copiar():
            await self.typ("hola")
            await self.keys("a", ["ctrl"])
            await self.keys("c", ["ctrl"])
            await self.keys("Right", [])
            await self.keys("v", ["ctrl"])
        await caso("Ctrl+A, Ctrl+C, Ctrl+V", "inp", copiar, "holahola")

        async def cortar():
            await self.typ("hola")
            await self.keys("a", ["ctrl"])
            await self.keys("x", ["ctrl"])
            await self.keys("v", ["ctrl"])
            await self.keys("v", ["ctrl"])
        await caso("Ctrl+X y pegar", "inp", cortar, "holahola")

        async def seleccion():
            await self.typ("abcd")
            await self.keys("Left", ["shift"])
            await self.keys("Left", ["shift"])
            await self.typ("Q")
        await caso("Mayús+flechas (seleccionar)", "inp", seleccion, "abQ")
        return out

    def _sm(self, mod=None, ch=None, save=False):
        """setmode que además recuerda el modo actual (para volver a él si ninguna otra combinación mejora)."""
        modo = self.modo
        if mod:
            modo["mod"] = mod
        if ch:
            modo["ch"] = ch
        return self.setmode(mod=mod, ch=ch, save=save)

    @staticmethod
    def _dif(esperado: str, obtenido) -> str:
        """Dónde empieza la diferencia: «esperado …xyz» / «salió …xwz» con unos caracteres de contexto."""
        e, o = str(esperado), str(obtenido)
        i = next((k for k in range(min(len(e), len(o))) if e[k] != o[k]), min(len(e), len(o)))
        a = max(0, i - 8)
        return f"difiere en el carácter {i + 1} (esperado «{e[a:i + 12]}», salió «{o[a:i + 12]}»; largo {len(e)} → {len(o)})"

    async def s_teclado(self) -> None:
        """Batería completa del teclado de QAM con el modo actual. Si algo falla, prueba todas las combinaciones de modos y deja el mejor (queda guardado)."""
        if not self.rects.get("ta"):
            return
        base = await self._bateria()
        fallos = [b for b in base if not b[1]]
        total = len(base)
        cps = max((len(b[2]) * 1000 / b[4]) for b in base if b[1] and b[4] > 0) if any(b[1] and b[4] > 0 for b in base) else 0
        det = f"{total - len(fallos)} de {total} casos bien" + (f"; escribe ~{cps:.0f} caracteres/s" if cps else "")
        if fallos:
            det += " — fallan: " + "; ".join(f"{b[0]}: {self._dif(b[2], b[3])}" for b in fallos[:6])
        self.res("teclado: batería completa", not fallos, det)
        if not fallos or not self.setmode:
            return
        # Matriz: cada forma de aplicar Ctrl y de escribir símbolos, con la misma batería. Solo se cambia de modo si alguna
        # combinación mejora CLARAMENTE lo que ya había (antes un empate o un resultado peor podía estropear un modo bueno).
        actual = (self.modo["mod"], self.modo["ch"])
        base_bien = total - len(fallos)
        marcador = []
        mods = (actual[0],) if getattr(self, "mod_ok", False) else ("keys", "slow", "lock")   # si Ctrl ya funciona con un modo, solo se compara cómo salen los símbolos (6 pruebas → 2)
        for m in mods:
            for c in ("levels", "remap"):
                self._sm(mod=m, ch=c)
                r = await self._bateria()
                bien = sum(1 for b in r if b[1])
                marcador.append((bien, m, c, [b[0] for b in r if not b[1]]))
        marcador.sort(key=lambda t: (-t[0], 0 if (t[1], t[2]) == actual else 1, 0 if t[1] == "lock" else 1))
        mejor = marcador[0]
        if mejor[0] > base_bien:
            elegido = mejor
        else:
            elegido = (base_bien, actual[0], actual[1], [b[0] for b in fallos])
        self._sm(mod=elegido[1], ch=elegido[2], save=True)
        tabla = " | ".join(f"{m}+{c}: {b}/{total}" for b, m, c, _ in sorted(marcador, key=lambda t: (t[1], t[2])))
        cambio = "cambia a" if (elegido[1], elegido[2]) != actual else "se queda en"   # mismo modo que al empezar (aunque la 2.ª pasada salga mejor): no es un cambio
        self.res("teclado: mejor combinación", elegido[0] >= total - 1,
                 f"{cambio} «{elegido[1]}» + «{elegido[2]}» ({elegido[0]}/{total}; al empezar {base_bien}/{total} con «{actual[0]}» + «{actual[1]}»). Todas: {tabla}"
                 + (f". Sigue fallando: {', '.join(elegido[3])}" if elegido[3] else ""))

    async def s_select(self) -> None:
        x, y = self.scr("sel")
        i = self.probe.mark()
        await self.tap(x, y)
        e = await self.probe.wait(i, "down", lambda d: d.get("id") == "sel", 1.0)   # el desplegable se traga el «click»; la pulsación sí llega
        await asyncio.sleep(0.5)
        await self.keys("Escape", [])
        self.res("tocar un desplegable", bool(e), "llegó la pulsación" if e else "no llegó la pulsación al desplegable")

    # ---- escenas (dev.78): pop-ups, vídeo, música, menús, pantalla completa
    async def scene(self, name: str) -> bool:
        i = self.probe.mark()
        self.probe.cmd = {"n": self.probe.cmd["n"] + 1, "scene": name}
        e = await self.probe.wait(i, "scene", lambda d: d.get("n") == name, 4.0)
        if e:
            self.rects = e["d"]["rects"]
            await asyncio.sleep(0.25)
        return bool(e)

    async def new_rects(self, i: int) -> None:
        e = await self.probe.wait(i, "rects", None, 2.0)
        if e:
            self.rects = e["d"]["rects"]

    @staticmethod
    def _fs(on: bool):
        return lambda d: d.get("on") is on and "err" not in d and "stage" not in d

    def _fs_info(self, i: int) -> str:
        ev = [e["d"] for e in self.probe.events[i:] if e["k"] == "fs"]
        peds = [d for d in ev if d.get("stage")]
        errs = [d.get("err") for d in ev if d.get("err")]
        fe = next((d.get("fe") for d in ev if "fe" in d), None)
        return ("el toque llegó y el navegador lo pidió" if peds else "el toque no llegó al botón ⛶") + (f"; error: {errs[0]}" if errs else "") + ("; el navegador tiene la pantalla completa desactivada" if fe is False else "")

    def last_media(self, id_: str, s_: str = "time", field: str = "t"):
        for e in reversed(self.probe.events):
            if e["k"] == "media" and e["d"].get("id") == id_ and e["d"].get("s") == s_:
                return e["d"].get(field)
        return None

    async def _popup(self, label: str, abrir: str, pid: str, cerrar: str, espera: float) -> None:
        i = self.probe.mark()
        await self.tap(*self.scr(abrir))
        e = await self.probe.wait(i, "popup", lambda d: d.get("id") == pid and d.get("open") is True, 1.5)
        if not e:
            self.res(label, False, "no se abrió el pop-up al tocar su botón")
            return
        await asyncio.sleep(espera)
        j = self.probe.mark()
        t = await self.tap(*self.scr(cerrar))
        e2 = await self.probe.wait(j, "popup", lambda d: d.get("id") == pid and d.get("open") is False, 1.5)
        self.res(label, bool(e2), "se cerró" if e2 else f"el toque en «{cerrar}» no cerró el pop-up", None if not e2 else (e2["t"] - t) * 1000)
        await asyncio.sleep(0.5)

    async def s_popups(self) -> None:
        if not await self.scene("popups"):
            self.res("pop-ups", False, "la página no cambió de escena")
            return
        await self._popup("pop-up modal: cerrar con ✕", "pm1", "m1", "m1x", 0.3)
        await self._popup("aviso de cookies: Rechazar", "pm2", "m2", "m2no", 0.3)
        await self._popup("anuncio: cerrar con una ✕ pequeña", "pm3", "m3", "m3x", 1.4)
        i = self.probe.mark()
        await self.tap(*self.scr("pl"))
        e = await self.probe.wait(i, "vis", lambda d: d.get("s") == "hidden", 3.0)
        if not e:
            self.res("enlace a pestaña nueva y cerrarla", False, "el enlace no abrió una pestaña nueva (¿el navegador lo bloqueó?)")
            return
        await asyncio.sleep(0.8)
        j = self.probe.mark()
        await self.keys("w", ["ctrl"])
        e2 = await self.probe.wait(j, "vis", lambda d: d.get("s") == "visible", 2.5)
        self.res("enlace a pestaña nueva y cerrarla", bool(e2), "se abrió y se cerró con Ctrl+W" if e2 else "la pestaña nueva no se cerró con Ctrl+W")
        await asyncio.sleep(0.4)

    async def _seek_tap(self, p: str, fx: float) -> float | None:
        i = self.probe.mark()
        await self.tap(*self.scr(p + "seek", fx, 0.5))
        e = await self.probe.wait(i, "media", lambda d: d.get("id") == p and d.get("s") == "seeked", 2.0)
        if not e or not e["d"].get("d"):
            return None
        return e["d"]["t"] / e["d"]["d"]

    async def _player(self, p: str, nombre: str) -> None:
        """Reproducir, saltar tocando la barra, arrastrar la barra, pausar, volumen tocando y arrastrando."""
        await asyncio.sleep(0.6)
        i = self.probe.mark()
        await self.tap(*self.scr(p + "play"))
        e = await self.probe.wait(i, "media", lambda d: d.get("id") == p and d.get("s") == "play", 3.0)
        if not e:
            err = next((ev["d"] for ev in self.probe.events[i:] if ev["k"] == "media" and ev["d"].get("s") == "error"), None)
            self.res(f"{nombre}: reproducir", False, "no empezó a reproducirse" + (f" (error de medio {err.get('c')})" if err else ""))
            return
        await asyncio.sleep(1.5)
        t = self.last_media(p) or 0
        self.res(f"{nombre}: reproducir", t > 0.8, f"avanzó hasta {t:.1f} s" if t > 0.8 else f"no avanza (en {t:.1f} s)")
        f = await self._seek_tap(p, 0.75)
        self.res(f"{nombre}: saltar tocando la barra", f is not None and 0.6 <= f <= 0.9, f"fue al {f * 100:.0f} % (pedido: 75 %)" if f is not None else "no llegó el salto")
        await asyncio.sleep(0.6)
        j = self.probe.mark()
        await self.tap_drag(*self.scr(p + "seek", 0.15, 0.5), *self.scr(p + "seek", 0.85, 0.5), 0.5)
        await asyncio.sleep(0.8)
        f2 = (self.last_media(p) or 0) / max(0.1, self.last_media(p, "time", "d") or 6)
        dr = next((ev["d"].get("n") for ev in self.probe.events[j:] if ev["k"] == "vdrag" and ev["d"].get("id") == p), None)
        self.res(f"{nombre}: arrastrar la barra de progreso (toca y arrastra)", f2 > 0.6, f"llegó al {f2 * 100:.0f} %" if f2 > 0.6 else f"llegó solo al {f2 * 100:.0f} %" + (" (el gesto no arrastró la barra)" if dr is None else f" ({dr} movimientos)"))
        j = self.probe.mark()
        await self.tap(*self.scr(p + "play"))
        e = await self.probe.wait(j, "media", lambda d: d.get("id") == p and d.get("s") == "pause", 2.0)
        self.res(f"{nombre}: pausar", bool(e), "pausado" if e else "no se pausó")
        j = self.probe.mark()
        await self.tap(*self.scr(p + "vol", 0.35, 0.5))
        e = await self.probe.wait(j, "media", lambda d: d.get("id") == p and d.get("s") == "vol", 1.5)
        v = e["d"]["vol"] if e else None
        self.res(f"{nombre}: volumen tocando la barra", v is not None and abs(v - 0.35) < 0.15, f"volumen {v:.2f} (pedido: 0.35)" if v is not None else "no llegó el toque")
        await asyncio.sleep(0.5)
        j = self.probe.mark()
        await asyncio.sleep(0.6)
        await self.tap_drag(*self.scr(p + "vol", 0.3, 0.5), *self.scr(p + "vol", 0.95, 0.5), 0.5)
        await asyncio.sleep(0.5)
        vols = [ev["d"]["vol"] for ev in self.probe.events[j:] if ev["k"] == "media" and ev["d"].get("id") == p and ev["d"].get("s") == "vol"]
        ult = vols[-1] if vols else None
        self.res(f"{nombre}: arrastrar el volumen (toca y arrastra)", ult is not None and ult > 0.75, f"volumen {ult:.2f}" if ult is not None else "el gesto no movió el control")

    async def s_video(self) -> None:
        if not await self.scene("video"):
            self.res("vídeo", False, "la página no cambió de escena")
            return
        await self._player("v", "vídeo")
        # pantalla completa del vídeo (dos veces: se sale tocando ⛶ y con Esc)
        for salida in ("⛶", "Esc"):
            i = self.probe.mark()
            await self.tap(*self.scr("vfs"))
            e = await self.probe.wait(i, "fs", self._fs(True), 6.0)
            if not e:
                self.fs_failed = True
                self.res("vídeo: pantalla completa", False, "no entró en pantalla completa: " + self._fs_info(i))
                return
            if salida == "⛶":
                self.res("vídeo: pantalla completa", True, f"{int(e['d']['iw'])}x{int(e['d']['ih'])} px CSS")
            await self.new_rects(i)
            old = (self.ax, self.ay)
            cal = await self._calib([(int(self.W * 0.30), int(self.H * 0.35)), (int(self.W * 0.62), int(self.H * 0.60))])   # sobre el vídeo, lejos de los controles
            if isinstance(cal, str):
                self.res("vídeo: tocar en pantalla completa", False, cal)
                await self.keys("Escape", [])
                self.ax, self.ay = old
                return
            self.ax, self.ay = cal
            await self.scene("video")   # posiciones nuevas con el diseño ya asentado
            if salida == "⛶":
                j = self.probe.mark()
                await self.tap(*self.scr("vplay"))
                e2 = await self.probe.wait(j, "media", lambda d: d.get("id") == "v" and d.get("s") in ("play", "pause"), 1.5)
                self.res("vídeo: tocar los controles en pantalla completa", bool(e2), "el toque llegó al botón" if e2 else f"el toque no llegó al botón de reproducir (botón en {[round(v) for v in self.rects.get('vplay', [])]} px CSS, calibración {self.ax[0]:.2f}·{self.ax[1]:.0f} / {self.ay[0]:.2f}·{self.ay[1]:.0f})")
                await asyncio.sleep(0.4)
            j = self.probe.mark()
            if salida == "⛶":
                await self.tap(*self.scr("vfs"))
            else:
                await self.keys("Escape", [])
            e3 = await self.probe.wait(j, "fs", self._fs(False), 4.0)
            if not e3:   # que no quede atascado: se prueba el otro camino
                await self.keys("Escape", [])
                e3 = await self.probe.wait(j, "fs", self._fs(False), 3.0)
                self.res(f"vídeo: salir de pantalla completa con {salida}", False, "no salió" + (" (sí con Esc)" if e3 and salida != "Esc" else ""))
            else:
                self.res(f"vídeo: salir de pantalla completa con {salida}", True, "salió")
            self.ax, self.ay = old
            if not e3:
                return
            await self.new_rects(j)
            await asyncio.sleep(0.5)
        await asyncio.sleep(0.2)
        await self.tap(*self.scr("vplay"))   # deja el vídeo parado
        await asyncio.sleep(0.4)

    async def s_audio(self) -> None:
        if not await self.scene("audio"):
            self.res("música", False, "la página no cambió de escena")
            return
        await self._player("a", "música")
        await self.tap(*self.scr("aplay"))   # que no quede sonando
        await asyncio.sleep(0.3)

    async def s_menus(self) -> None:
        if not await self.scene("menu"):
            self.res("menús", False, "la página no cambió de escena")
            return
        # desplegable nativo largo (como los menús del navegador: es una ventana emergente aparte). Tres pruebas para saber DÓNDE falla
        x, y, w, h = self.rects["sel2"]
        sx, sy = self.scr("sel2")
        bottom = round(self.ay[1] + (y + h) * self.ay[0])

        async def abrir() -> bool:
            i = self.probe.mark()
            await self.tap(sx, sy)
            ok = bool(await self.probe.wait(i, "down", lambda d: d.get("id") == "sel2", 1.5))
            await asyncio.sleep(0.9)
            return ok

        async def cierra() -> None:
            await self.keys("Escape", [])
            await asyncio.sleep(0.5)

        ab = await abrir()
        j = self.probe.mark()
        for _ in range(5):
            await self.keys("Down", [])
        await self.keys("Return", [])
        e0 = await self.probe.wait(j, "change", lambda d: d.get("id") == "sel2", 1.5)
        self.res("desplegable largo: elegir con el teclado", bool(e0), f"eligió «{e0['d']['v']}»" if e0 else "no eligió nada" + ("" if ab else " (ni siquiera se abrió)"))
        if not e0:
            await cierra()
        await asyncio.sleep(0.4)
        ab = await abrir()
        j = self.probe.mark()
        await self.tap(sx, bottom + 90)   # segunda o tercera fila de la lista, sin desplazar
        e1 = await self.probe.wait(j, "change", lambda d: d.get("id") == "sel2", 1.5)
        self.res("desplegable largo: elegir tocando una opción", bool(e1), f"eligió «{e1['d']['v']}»" if e1 else "el toque no eligió nada" + ("" if ab else " (ni siquiera se abrió)"))
        if not e1:
            await cierra()
        await asyncio.sleep(0.4)
        ab = await abrir()
        prev = e1["d"]["i"] if e1 else -1
        await self.drag(sx, bottom + 220, sx, bottom + 40, 0.5)   # dedo hacia arriba dentro de la lista: baja
        await asyncio.sleep(1.2)
        j = self.probe.mark()
        await self.tap(sx, bottom + 28)   # primera fila visible
        e2 = await self.probe.wait(j, "change", lambda d: d.get("id") == "sel2", 1.5)
        if e2:
            k = e2["d"]["i"]
            self.res("desplegable largo: desplazar con el dedo y elegir", k >= 4 and k != prev, f"eligió «{e2['d']['v']}»" + ("" if k >= 4 else " (la lista no se desplazó: eligió una de las primeras)"))
        else:
            await cierra()
            self.res("desplegable largo: desplazar con el dedo y elegir", False, "no se eligió nada" + ("" if ab else " (ni siquiera se abrió)"))
        await asyncio.sleep(0.6)
        # menú de la página con scroll
        j = self.probe.mark()
        await self.tap(*self.scr("hmb"))
        e = await self.probe.wait(j, "menu", lambda d: d.get("open") is True, 1.5)
        if not e:
            self.res("menú de la página: abrir, desplazar y elegir", False, "no se abrió el menú")
            return
        await asyncio.sleep(0.4)
        mx, my = self.scr("hmenu")
        j = self.probe.mark()
        await self.drag(mx, my + 90, mx, my - 90, 0.5)
        await asyncio.sleep(1.0)
        tops = [ev["d"]["top"] for ev in self.probe.events[j:] if ev["k"] == "mscroll"]
        tp = max(tops) if tops else 0
        j = self.probe.mark()
        await self.tap(mx, my - 80 + 20)   # una fila de las de arriba (tras desplazar)
        e2 = await self.probe.wait(j, "mitem", None, 1.2)
        okm = tp > 40 and bool(e2)
        self.res("menú de la página: abrir, desplazar y elegir", okm, f"desplazó {tp} px y eligió «Elemento {e2['d']['i']}»" if e2 and tp > 40 else (f"desplazó {tp} px pero no llegó el toque a una fila" if tp > 40 else "el dedo no desplazó el menú"))
        await self.tap(*self.scr("hmb"))
        await asyncio.sleep(0.4)

    def _last_geo(self):
        for e in reversed(self.probe.events):
            if e["k"] in ("resize", "scene", "ready") and "iw" in e["d"]:
                return e["d"]
        return {}

    async def s_pantalla_navegador(self) -> None:
        if not await self.scene("base"):
            self.res("pantalla completa del navegador", False, "la página no volvió a la escena base")
            return
        g0 = self._last_geo()
        i = self.probe.mark()
        await self.keys("F11", [])
        end = time.monotonic() + 4.0
        e = None
        while time.monotonic() < end and not e:   # entró si la página crece (se oculta la barra) o llega a toda la pantalla
            await asyncio.sleep(0.25)
            for ev in self.probe.events[i:]:
                if ev["k"] == "resize" and (ev["d"].get("ih", 0) >= g0.get("ih", 0) + 20 or ev["d"].get("ih", 0) >= ev["d"].get("sh", 1e9) - 8):
                    e = ev
                    break
        g1 = self._last_geo()
        if not e:
            if (g1.get("iw"), g1.get("ih")) != (g0.get("iw"), g0.get("ih")):   # algo cambió: se deshace para no dejar el navegador raro
                await self.keys("F11", [])
                await asyncio.sleep(1.0)
            self.fs_failed = True
            self.res("pantalla completa del navegador (F11)", False, f"tamaño de la página {g0.get('iw')}x{g0.get('ih')} → {g1.get('iw')}x{g1.get('ih')} (pantalla {g1.get('sw')}x{g1.get('sh')}): F11 no cambió el tamaño")
            return
        self.res("pantalla completa del navegador (F11)", True, f"{int(g0.get('iw', 0))}x{int(g0.get('ih', 0))} → {int(e['d']['iw'])}x{int(e['d']['ih'])} px CSS")
        await self.new_rects(i)
        old = (self.ax, self.ay)
        cal = await self._calib([(int(self.W * 0.30), int(self.H * 0.55)), (int(self.W * 0.62), int(self.H * 0.80))])
        if isinstance(cal, str):
            self.res("tocar en pantalla completa del navegador", False, cal)
        else:
            self.ax, self.ay = cal
            await self.scene("base")
            bx, by, bw, bh = self.rects["box1"]   # en medio de una caja: arriba, el navegador enseña su barra al acercarse al borde
            cx, cy = bx + bw / 2, by + bh / 2
            j = self.probe.mark()
            await self.tap(*self.scr("box1"))
            e2 = await self.probe.wait(j, "click", lambda d: abs(d.get("cx", -1e9) - cx) < 25 and abs(d.get("cy", -1e9) - cy) < 25, 1.2)
            self.res("tocar en pantalla completa del navegador", bool(e2), "llegó el clic" if e2 else "el toque no llegó a la página")
        j = self.probe.mark()
        await self.keys("F11", [])
        e3 = await self.probe.wait(j, "resize", lambda d: d.get("ih", 0) <= g0.get("ih", 0) + 10, 4.0)
        self.res("salir de pantalla completa del navegador (F11)", bool(e3), "salió" if e3 else "sigue en pantalla completa")
        self.ax, self.ay = old
        await self.new_rects(j)
        await asyncio.sleep(0.5)

    async def _pscroll(self, i: int):
        await asyncio.sleep(0.4)
        e = next((ev for ev in reversed(self.probe.events[i:]) if ev["k"] == "pscroll"), None)
        return (e["d"]["top"], e["d"]["left"]) if e else (0, 0)

    async def _iw(self, want, why: str, i: int, timeout: float = 2.5):
        e = await self.probe.wait(i, "resize", want, timeout)
        return e["d"]["iw"] if e else None

    async def s_pagina(self) -> None:
        """Desplazar la página en vertical, en horizontal, en diagonal y con dos dedos; zoom con dos dedos (separar = acercar, juntar = alejar)."""
        if not await self.scene("pagina"):
            self.res("página grande", False, "la página no cambió de escena")
            return
        W, H = self.W, self.H
        cx, cy = W // 2, H // 2
        dv, dh = int(H * 0.30), int(W * 0.25)
        i = self.probe.mark()
        await self.drag(cx, cy + dv, cx, cy - dv, 0.5)
        await asyncio.sleep(1.5)
        top, left = await self._pscroll(i)
        self.res("scroll vertical de la página", top > 100 and left < 40, f"bajó {top} px (a los lados {left} px)" if top > 100 else f"no bajó (arriba={top}, lado={left})")
        await self.scene("pagina")   # vuelve a (0, 0)
        i = self.probe.mark()
        await self.drag(cx + dh, cy, cx - dh, cy, 0.5)
        await asyncio.sleep(1.5)
        top2, left2 = await self._pscroll(i)
        self.res("scroll horizontal de la página", left2 > 100 and top2 < 40, f"fue {left2} px a la derecha (arriba/abajo {top2} px)" if left2 > 100 else f"no se movió en horizontal (lado={left2})")
        await self.scene("pagina")
        i = self.probe.mark()
        await self.drag(cx + dh // 2, cy + dv // 2, cx - dh // 2, cy - dv // 2, 0.5)
        await asyncio.sleep(1.5)
        top3, left3 = await self._pscroll(i)
        self.res("scroll en diagonal", top3 > 60 and left3 > 60, f"vertical {top3} px y horizontal {left3} px")
        await self.scene("pagina")
        i = self.probe.mark()
        sp = int(W * 0.06)
        await self.drag2((cx - sp, cy + dv), (cx + sp, cy + dv), (cx - sp, cy - dv), (cx + sp, cy - dv), 0.6)   # dos dedos juntos hacia arriba
        await asyncio.sleep(1.5)
        top4, _ = await self._pscroll(i)
        self.res("scroll con dos dedos", top4 > 60, f"vertical {top4} px" if top4 > 60 else "los dos dedos no desplazaron la página")
        # zoom: separar los dedos acerca (la página ocupa menos px CSS); juntarlos aleja
        g = self._last_geo()
        iw0 = g.get("iw", 0)
        i = self.probe.mark()
        await self.drag2((cx - 60, cy), (cx + 60, cy), (cx - 340, cy), (cx + 340, cy), 0.7)
        iw1 = await self._iw(lambda d: d.get("iw", 1e9) < iw0 - 20, "acerca", i, 2.5)
        self.res("zoom con dos dedos: separar acerca", iw1 is not None, f"la página pasó de {int(iw0)} a {int(iw1)} px CSS de ancho" if iw1 else f"el zoom no cambió (ancho {int(iw0)} px CSS)")
        i = self.probe.mark()
        await self.keys("0", ["ctrl"])   # zoom al 100 %
        await self._iw(lambda d: abs(d.get("iw", 0) - iw0) < 6, "100", i, 2.5)
        await asyncio.sleep(0.5)
        i = self.probe.mark()
        await self.drag2((cx - 340, cy), (cx + 340, cy), (cx - 60, cy), (cx + 60, cy), 0.7)
        iw2 = await self._iw(lambda d: d.get("iw", 0) > iw0 + 20, "aleja", i, 2.5)
        self.res("zoom con dos dedos: juntar aleja", iw2 is not None, f"la página pasó de {int(iw0)} a {int(iw2)} px CSS de ancho" if iw2 else f"el zoom no cambió (ancho {int(iw0)} px CSS)")
        i = self.probe.mark()
        await self.keys("0", ["ctrl"])
        await self._iw(lambda d: abs(d.get("iw", 0) - iw0) < 6, "100", i, 2.5)
        await asyncio.sleep(0.5)

    async def s_experimentos(self) -> None:
        """Experimentos para saber QUÉ hace falta cuando algo falla con un navegador concreto: forma de pulsar en listas emergentes y pantalla completa."""
        # 1) toque en una lista emergente: ¿qué pulsación acepta?
        if await self.scene("menu"):
            sx, sy = self.scr("sel2")
            x, y, w, h = self.rects["sel2"]
            ty = round(self.ay[1] + (y + h) * self.ay[0]) + 90
            V = {
                "A rápida (20 ms antes, 70 ms pulsado)": [("move", 0, 0), ("wait", 0, 0.02), ("btn", 1, 0), ("wait", 0, 0.07), ("btn", 0, 0)],
                "B con 250 ms de espera antes": [("move", 0, 0), ("wait", 0, 0.25), ("btn", 1, 0), ("wait", 0, 0.07), ("btn", 0, 0)],
                "C moviendo el puntero dentro de la lista": [("move", 0, -3), ("wait", 0, 0.06), ("move", 0, 0), ("wait", 0, 0.2), ("btn", 1, 0), ("wait", 0, 0.1), ("btn", 0, 0)],
                "D lenta (500 ms antes, 250 ms pulsado)": [("move", 0, 0), ("wait", 0, 0.5), ("btn", 1, 0), ("wait", 0, 0.25), ("btn", 0, 0)],
            }
            res = {}
            await self._diag_popup()
            for k, pasos in V.items():
                res[k] = await self._variante_t(k, pasos, sx, ty)
            buenas = [k[0] for k, v in res.items() if v]
            self.res("experimento: pulsar en una lista emergente", bool(buenas), "funcionan las variantes: " + (", ".join(buenas) if buenas else "ninguna") + " — " + "; ".join(f"{k[0]}={'sí' if v else 'no'}" for k, v in res.items()))
        # 2) pantalla completa «a mano»: ponerle a la ventana el estado que un gestor de ventanas le pondría
        if self.setfs_cb and self.fs_failed:
            await self.scene("video")
            i = self.probe.mark()
            await self.tap(*self.scr("vfs"))
            await asyncio.sleep(0.2)
            self.setfs_cb(True)
            e = await self.probe.wait(i, "fs", self._fs(True), 4.0)
            self.res("experimento: pantalla completa del vídeo poniendo el estado de la ventana", bool(e), "funciona: el navegador entró en pantalla completa" if e else "tampoco así entró")
            if e:
                j = self.probe.mark()
                await self.keys("Escape", [])
                await self.probe.wait(j, "fs", self._fs(False), 3.0)
            self.setfs_cb(False)
            await asyncio.sleep(0.8)
            await self.scene("base")
            g0 = self._last_geo()
            i = self.probe.mark()
            await self.keys("F11", [])
            await asyncio.sleep(0.2)
            self.setfs_cb(True)
            await asyncio.sleep(1.5)
            g1 = self._last_geo()
            crecio = g1.get("ih", 0) >= g0.get("ih", 0) + 20
            self.res("experimento: F11 poniendo el estado de la ventana", crecio, f"{int(g0.get('iw', 0))}x{int(g0.get('ih', 0))} → {int(g1.get('iw', 0))}x{int(g1.get('ih', 0))} px CSS")
            if crecio:
                await self.keys("F11", [])
                await asyncio.sleep(0.4)
            self.setfs_cb(False)
            await asyncio.sleep(1.0)
            await self.scene("base")

    async def _diag_popup(self) -> None:
        """Abre la lista y apunta qué ventanas de X aparecen y a cuál va el puntero sobre la lista: si la lista es una ventana aparte, un clic fuera de ella la cierra."""
        x = self.r._x
        if not hasattr(x, "windows"):
            return
        sx0, sy0 = self.scr("sel2")
        antes = {w[0] for w in x.windows()}
        await self.tap(sx0, sy0)
        await asyncio.sleep(0.9)
        nuevas = [w for w in x.windows() if w[0] not in antes]
        _x0, y0, _w, h = self.rects["sel2"]
        ty = round(self.ay[1] + (y0 + h) * self.ay[0]) + 90
        x.move_abs(sx0, ty)
        x.flush()
        await asyncio.sleep(0.15)
        px, py, ch = x.pointer_child()
        lista = ", ".join(f"{hex(w[0])}@{w[1]},{w[2]} {w[3]}x{w[4]}{' emergente' if w[5] else ''}" for w in nuevas) or "ninguna"
        dentro = any(w[1] <= px < w[1] + w[3] and w[2] <= py < w[2] + w[4] for w in nuevas)
        self.res("experimento: ventanas al abrir la lista", True, f"nuevas: {lista}; puntero en {px},{py} sobre {hex(ch)} ({'dentro de una ventana nueva' if dentro else 'fuera de las nuevas'})")
        await self.keys("Escape", [])
        await asyncio.sleep(0.4)

    async def _variante_t(self, nombre: str, pasos: list, sx: int, ty: int) -> bool:
        await self.scene("menu")
        sx0, sy0 = self.scr("sel2")
        i = self.probe.mark()
        await self.tap(sx0, sy0)
        await self.probe.wait(i, "down", lambda d: d.get("id") == "sel2", 1.5)
        await asyncio.sleep(0.9)
        x = self.r._x
        j = self.probe.mark()
        for (acc, a, b) in pasos:
            if acc == "move":
                x.move_abs(sx + a, ty + b)
                x.flush()
            elif acc == "btn":
                x.button(1, bool(a))
                x.flush()
            else:
                await asyncio.sleep(b)
        e = await self.probe.wait(j, "change", lambda d: d.get("id") == "sel2", 1.2)
        if not e:
            await self.keys("Escape", [])
            await asyncio.sleep(0.4)
        return bool(e)

    async def s_mando(self) -> None:
        """¿El navegador ve el control? (Xbox Cloud Gaming y similares). Único paso que pide una mano: pulsar A cuando la página lo diga."""
        i = self.probe.mark()
        if not await self.scene("mando"):
            self.res("mando en el navegador", False, "la página no cambió de escena")
            return
        await self.probe.wait(i, "gp", lambda d: d.get("api") is False or bool(d.get("p")), 12.0)
        await asyncio.sleep(0.3)
        ok, det = gamepad_result([e["d"] for e in self.probe.since(i, "gp")])
        self.res("mando en el navegador", ok, det)
        await self.scene("base")

    async def s_pestanas(self) -> None:
        async def vis(want: str, label: str, fn) -> bool:
            i = self.probe.mark()
            t = time.monotonic()
            await fn()
            e = await self.probe.wait(i, "vis", lambda d: d.get("s") == want, 2.0)
            return self.res(label, bool(e), "ok" if e else f"la página no pasó a «{want}»", None if not e else (e["t"] - t) * 1000)
        a = await vis("hidden", "pestaña nueva (Ctrl+T)", lambda: self.keys("t", ["ctrl"]))
        if not a:
            return
        await asyncio.sleep(0.8)
        b = await vis("visible", "pestaña anterior (LB: Ctrl+Re Pág)", lambda: self.keys("Prior", ["ctrl"]))
        await asyncio.sleep(0.5)
        c = False
        if b:
            c = await vis("hidden", "pestaña siguiente (RB: Ctrl+Av Pág)", lambda: self.keys("Next", ["ctrl"]))
            await asyncio.sleep(0.5)
            if not c:   # no pasó a la nueva: se va a ella por la fuerza para poder cerrarla
                await self.keys("Next", ["ctrl"])
                await asyncio.sleep(0.5)
        await vis("visible", "cerrar pestaña (Ctrl+W)", lambda: self.keys("w", ["ctrl"]))
