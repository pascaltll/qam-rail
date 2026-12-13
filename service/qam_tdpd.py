#!/usr/bin/env python3
"""Servicio de TDP de QAM Rail. Corre como root y hace UNA cosa: fijar la potencia del equipo dentro del rango
que declara el kernel. Sin colas: atiende una petición por conexión y siempre manda la última.

Protocolo (socket Unix, una línea JSON de ida y otra de vuelta):
  {"op": "state", "game": k}     -> estado (el de ese juego; sin «game», el del activo)
  (La general es un solo valor; cada juego guarda uno con cargador y otro en batería.)
  {"op": "set", "watts": 15}     -> potencia general: aplica y recuerda (si el juego activo tiene perfil, solo recuerda)
  {"op": "set", "watts": 20, "game": k} -> perfil propio de ese juego
  {"op": "game", "game": k|null} -> qué juego está en marcha: aplica su perfil o vuelve a la general
  {"op": "boost", "watts": 9}    -> subida temporal (no se guarda; caduca sola si no se repite). Sin «watts», la quita
  {"op": "forget", "game": k}    -> el juego vuelve a seguir la general
  {"op": "release"}              -> olvida todo (no vuelve a aplicar tras suspender)
No acepta rutas ni órdenes del cliente. Solo responden root y el usuario indicado con --uid.
"""
import argparse
import glob
import json
import os
import selectors
import socket
import struct
import sys
import time

RAILS = ("ppt_pl1_spl", "ppt_pl2_sppt", "ppt_pl3_fppt")   # sostenido, pico lento, pico rápido
PRESETS = {"quiet": 10, "balanced": 15, "turbo": 25}
TICK_S = 2.0
SETTLE_TICKS = 4    # tras arrancar, suspender o cambiar el cargador el firmware mueve los límites: se insiste unos segundos
MAX_LINE = 512
MAX_GAMES = 500
BOOST_TTL_S = 90    # una subida temporal que no se renueva se quita sola
GAME_TTL_S = 120    # QAM Rail repite el juego cada 30 s; si calla (plugin apagado o caído) se da por cerrado


def log(text):
    """A journalctl -u qam-tdp."""
    print(text, flush=True)


def _slot(value):
    """{"bat": W, "ac": W}. Un número suelto (formato anterior) vale para los dos."""
    if isinstance(value, dict):
        return {k: int(value[k]) for k in ("bat", "ac") if value.get(k) is not None}
    return {} if value is None else {"bat": int(value), "ac": int(value)}


def _read(path):
    try:
        with open(path) as f:
            return f.read().strip()
    except OSError:
        return ""


class Power:
    def __init__(self, sys_root="/sys", state_file="/var/lib/qam-tdp/state.json", clock=time.monotonic):
        self.sys, self.state_file, self.clock = sys_root, state_file, clock
        self.seen = clock()
        self.boost, self.boost_until = None, 0.0
        self.dirs = {}
        for rail in RAILS:
            found = sorted(glob.glob(f"{sys_root}/class/firmware-attributes/*/attributes/{rail}"))
            if found:
                self.dirs[rail] = found[0]
        self.general, self.games = None, {}     # hasta que alguien pida un valor, no se toca nada
        try:
            with open(state_file) as f:
                data = json.load(f)
            general = data.get("watts")
            if isinstance(general, dict):   # formato dev.194: había dos; vale el de la alimentación de ahora
                general = self.pick(_slot(general))
            general = None if general is None else int(general)
            games = {str(k): _slot(v) for k, v in data.get("games", {}).items()}
            self.general, self.games = general, {k: v for k, v in games.items() if v}
        except (OSError, ValueError, KeyError, TypeError, AttributeError, OverflowError):
            pass
        self.active = None              # juego en marcha; lo avisa QAM Rail
        self.base = None                # lo que había antes de un perfil, si nunca se fijó una general
        self.external = False
        self.error = ""
        self.last_ac = self.on_ac()
        self.last_profile = self.platform_profile()
        self.settle = SETTLE_TICKS      # al arrancar (p. ej. tras reiniciar) se vuelve a poner lo guardado

    def _num(self, rail, name):
        try:
            return int(_read(f"{self.dirs[rail]}/{name}"))
        except (KeyError, ValueError):
            return None

    def limits(self):
        lo, hi = self._num("ppt_pl1_spl", "min_value"), self._num("ppt_pl1_spl", "max_value")
        return (lo, hi) if lo is not None and hi is not None and 0 < lo <= hi else None

    def _clamp_rail(self, rail, watts):
        lo, hi = self._num(rail, "min_value"), self._num(rail, "max_value")
        return watts if lo is None or hi is None else min(hi, max(lo, watts))

    def apply(self, watts):
        """Escribe los tres límites y los relee; si uno falla, deja todos como estaban.
        Al subir se empieza por el pico y al bajar por el sostenido (sostenido <= pico)."""
        now = self._num("ppt_pl1_spl", "current_value")
        rails = [r for r in RAILS if r in self.dirs]
        if now is not None and watts > now:
            rails.reverse()
        done = []
        try:
            for rail in rails:
                target, old = self._clamp_rail(rail, watts), self._num(rail, "current_value")
                if old == target:
                    continue
                done.append((rail, old))
                self._put(rail, target)
                if self._num(rail, "current_value") != target:
                    raise OSError(0, f"{rail} no aceptó {target} W")
        except OSError:
            for rail, old in reversed(done):
                try:
                    if old is not None:
                        self._put(rail, old)
                except OSError:
                    pass
            raise
        if done:
            log(f"escrito {watts} W")

    def _put(self, rail, watts):
        with open(f"{self.dirs[rail]}/current_value", "w") as f:
            f.write(str(watts))

    def platform_profile(self):
        return _read(f"{self.sys}/firmware/acpi/platform_profile")

    def source(self):
        return "ac" if self.on_ac() else "bat"

    def pick(self, slot):
        """El valor para la alimentación actual; si aún no se fijó, el de la otra."""
        mine = self.source()
        return slot.get(mine, slot.get("ac" if mine == "bat" else "bat"))

    @property
    def saved(self):
        """La potencia que debe estar puesta ahora (None: no se toca nada)."""
        return self.pick(self.games[self.active]) if self.active in self.games else self.general

    @property
    def wanted(self):
        """Lo guardado, o la subida temporal si la hay y es mayor."""
        saved = self.saved
        return saved if self.boost is None else max(self.boost, saved or 0)

    def set_boost(self, watts):
        if watts is None:
            return self.end_boost()
        lim = self.limits()
        if lim is None or not self._valid(watts):
            return {"ok": False, "detail": "bad-value"}
        watts = min(lim[1], max(lim[0], round(watts)))
        if self.saved is None and self.base is None:
            self.base = self._num("ppt_pl1_spl", "current_value")
        fresh, self.boost, self.boost_until = self.boost != watts, watts, self.clock() + BOOST_TTL_S
        if fresh:
            log(f"subida temporal a {watts} W")
            if not self._write(self.wanted):
                self.boost = None
                return {"ok": False, "detail": "write-failed"}
        return {"ok": True}

    def end_boost(self):
        if self.boost is None:
            return {"ok": True}
        self.boost = None
        log("fin de la subida temporal")
        target = self.saved
        if target is None:
            target, self.base = self.base, None
        if target is not None and self.limits() is not None:
            self._write(target)
        return {"ok": True}

    @staticmethod
    def _valid(watts):
        """Un número razonable: ni booleanos, ni infinitos, ni enteros enormes (reventaban math.isfinite)."""
        return not isinstance(watts, bool) and isinstance(watts, (int, float)) and -10000 < watts < 10000

    @staticmethod
    def game_key(game):
        ok = isinstance(game, str) and 0 < len(game) <= 128 and game.isprintable()
        return game if ok else None

    def _write(self, watts):
        try:
            self.apply(watts)
        except OSError as e:
            error = f"{type(e).__name__}: {e.strerror}"
            if error != self.error:
                log(f"fallo al escribir {watts} W: {error}")
            self.error = error
            return False
        self.external, self.error = False, ""
        return True

    def set(self, watts, game=None):
        lim = self.limits()
        if lim is None:
            return {"ok": False, "detail": "unsupported"}
        if not self._valid(watts):
            return {"ok": False, "detail": "bad-value"}
        if game is not None and (self.game_key(game) is None or (game not in self.games and len(self.games) >= MAX_GAMES)):
            return {"ok": False, "detail": "bad-game"}
        watts = min(lim[1], max(lim[0], round(watts)))
        if game is not None and self.general is None and self.base is None:
            self.base = self._num("ppt_pl1_spl", "current_value")
        # La general con un juego de perfil propio delante solo se recuerda: manda el perfil.
        boosted, self.boost = self.boost, None          # lo que pide la persona manda sobre la subida
        if game is None and self.active in self.games:
            if boosted is not None:
                self._write(self.saved)
        elif not self._write(watts):
            return {"ok": False, "detail": "write-failed", "requested_w": watts, "applied_w": self._num("ppt_pl1_spl", "current_value")}
        if game is None:
            self.general, self.base = watts, None
        else:
            self.games.setdefault(game, {})[self.source()], self.active = watts, game
            self.seen = self.clock()
        log(f"pedido {watts} W " + (f"para el juego {game!r} ({self.source()})" if game else "como general"))
        self._save()
        return {"ok": True, "requested_w": watts, "applied_w": self._num("ppt_pl1_spl", "current_value")}

    def activate(self, game):
        """Cambió el juego en marcha: su perfil si lo tiene; si no, la general (o lo que había antes)."""
        if game is not None and self.game_key(game) is None:
            return {"ok": False, "detail": "bad-game"}
        self.seen = self.clock()
        if game == self.active:
            return {"ok": True}
        log(f"juego: {self.active!r} -> {game!r}")
        self.end_boost()
        had_profile = self.active in self.games
        self.active = game
        if game in self.games and self.general is None and self.base is None:
            self.base = self._num("ppt_pl1_spl", "current_value")
        target = self.wanted
        if target is None and had_profile:
            target, self.base = self.base, None
        if target is not None and self.limits() is not None:
            self._write(target)
        return {"ok": True}

    def forget(self, game):
        if self.games.pop(game, None) is not None:
            log(f"perfil borrado: {game!r}")
            self._save()
            if game == self.active:
                target = self.general if self.general is not None else self.base
                if target is not None:
                    self._write(target)
                if self.general is None:
                    self.base = None
        return {"ok": True}

    def release(self):
        log("olvidado todo")
        self.general, self.games, self.base, self.external, self.boost = None, {}, None, False, None
        try:
            os.remove(self.state_file)
        except OSError:
            pass
        return {"ok": True}

    def _save(self):
        try:
            os.makedirs(os.path.dirname(self.state_file), exist_ok=True)
            tmp = self.state_file + ".tmp"
            with open(tmp, "w") as f:
                json.dump({"watts": self.general, "games": self.games}, f)
            os.replace(tmp, self.state_file)
        except OSError as e:
            self.error = f"no se pudo guardar: {e.strerror}"

    def tick(self, resumed):
        """Vuelve a aplicar tras suspender, cambiar el cargador o el perfil del sistema. Fuera de eso, si otro
        cambia el valor solo se avisa."""
        if self.active is not None and self.clock() - self.seen > GAME_TTL_S:
            log(f"sin noticias del juego {self.active!r}: se da por cerrado")
            self.activate(None)
        if self.boost is not None and self.clock() > self.boost_until:
            self.end_boost()
        ac, profile = self.on_ac(), self.platform_profile()
        why = [t for t, hit in (("suspensión", resumed), ("cargador " + ("puesto" if ac else "quitado"), ac != self.last_ac),
                                (f"perfil del sistema {profile}", profile != self.last_profile)) if hit]
        if why:
            log("se repone tras: " + ", ".join(why))
            self.last_ac, self.last_profile, self.settle = ac, profile, SETTLE_TICKS
        wanted = self.wanted
        if wanted is None or self.limits() is None:
            return
        if self.settle > 0:
            self.settle -= 1
            self._write(wanted)
            return
        read = [(self._num(r, "current_value"), self._clamp_rail(r, wanted)) for r in RAILS if r in self.dirs]
        off = [now for now, want in read if now is not None and now != want]      # los tres, no solo el sostenido
        external, now = bool(off), off[0] if off else None
        if external and not self.external:
            log(f"otro programa puso {now} W (se quería {wanted} W); no se pelea")
        self.external = external

    def on_ac(self):
        return any(_read(f"{d}/type") == "Mains" and _read(f"{d}/online") == "1" for d in glob.glob(f"{self.sys}/class/power_supply/*"))

    def draw_w(self):
        for d in glob.glob(f"{self.sys}/class/hwmon/hwmon*"):
            if _read(f"{d}/name") == "amdgpu":
                raw = _read(f"{d}/power1_average") or _read(f"{d}/power1_input")
                if raw.isdigit():
                    return round(int(raw) / 1e6, 1)
        return None

    def state(self, game=None):
        lim = self.limits()
        if lim is None:
            return {"ok": True, "supported": False}
        clamp = lambda w: min(lim[1], max(lim[0], w))       # noqa: E731
        now = self._num("ppt_pl1_spl", "current_value")
        key = self.game_key(game) or self.active
        general = next((w for w in (self.general, self.base, now) if w is not None), None)
        return {"ok": True, "supported": True, "min": lim[0], "max": lim[1], "applied_w": now,
                "profiles": True, "boosts": True, "game": key, "follows_global": key not in self.games, "global_watts": general,
                "watts": self.pick(self.games[key]) if key in self.games else general, "per_source": key is not None, "on_ac": self.on_ac(), "draw_w": self.draw_w(),
                "presets": {k: clamp(lim[1] if k == "turbo" and self.on_ac() else v) for k, v in PRESETS.items()}, "external_change": self.external, "error": self.error}

    def handle(self, line):
        try:
            req = json.loads(line)
            op = req.get("op")
        except (ValueError, AttributeError):
            return {"ok": False, "detail": "bad-request"}
        game = req.get("game")
        if op == "state":
            return self.state(game)
        if op == "set":
            return self.set(req.get("watts"), game)
        if op == "game":
            return self.activate(game)
        if op == "boost":
            return self.set_boost(req.get("watts"))
        if op == "forget":
            return self.forget(self.game_key(game))
        if op == "release":
            return self.release()
        return {"ok": False, "detail": "unknown-op"}


def _suspended_total():
    return time.clock_gettime(time.CLOCK_BOOTTIME) - time.clock_gettime(time.CLOCK_MONOTONIC)


def serve(power, path, uid, stop=lambda: False, tick_s=TICK_S):
    try:
        os.remove(path)
    except FileNotFoundError:
        pass
    srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    srv.bind(path)
    os.chmod(path, 0o600)
    if uid != os.getuid():
        os.chown(path, uid, -1)
    srv.listen(8)
    sel = selectors.DefaultSelector()
    sel.register(srv, selectors.EVENT_READ)
    slept, last = _suspended_total(), time.monotonic()
    try:
        while not stop():
            if sel.select(tick_s):
                conn, _ = srv.accept()
                with conn:
                    conn.settimeout(0.5)        # un cliente lento no retiene a los demás
                    try:
                        peer = struct.unpack("3i", conn.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, 12))[1]
                        if peer not in (0, uid):
                            continue
                        line = conn.makefile("rb").readline(MAX_LINE)
                        conn.sendall(json.dumps(power.handle(line)).encode() + b"\n")
                    except OSError:
                        pass
            if time.monotonic() - last >= tick_s:
                last, total = time.monotonic(), _suspended_total()
                power.tick(total - slept > 1.0)
                slept = total
    finally:
        sel.close()
        srv.close()


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--uid", type=int, required=True)
    ap.add_argument("--socket", default="/run/qam-tdp/sock")
    args = ap.parse_args(argv)
    power = Power()
    if power.limits() is None:
        print("Este equipo no expone los límites de potencia.", file=sys.stderr)
    serve(power, args.socket, args.uid)


if __name__ == "__main__":
    main()
