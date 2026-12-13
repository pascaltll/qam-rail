#!/usr/bin/env python3
"""Servicio de TDP de QAM Rail. Corre como root y hace UNA cosa: fijar la potencia del equipo dentro del rango
que declara el kernel. Sin colas: atiende una petición por conexión y siempre manda la última.

Protocolo (socket Unix, una línea JSON de ida y otra de vuelta):
  {"op": "state"}                -> estado actual
  {"op": "set", "watts": 15}     -> aplica y recuerda
  {"op": "release"}              -> deja de recordar (no vuelve a aplicar tras suspender)
No acepta rutas ni órdenes del cliente. Solo responden root y el usuario indicado con --uid.
"""
import argparse
import glob
import json
import math
import os
import selectors
import socket
import struct
import sys
import time

RAILS = ("ppt_pl1_spl", "ppt_pl2_sppt", "ppt_pl3_fppt")   # sostenido, pico lento, pico rápido
PRESETS = {"quiet": 10, "balanced": 15, "turbo": 25}
TICK_S = 2.0
MAX_LINE = 512


def _read(path):
    try:
        with open(path) as f:
            return f.read().strip()
    except OSError:
        return ""


class Power:
    def __init__(self, sys_root="/sys", state_file="/var/lib/qam-tdp/state.json"):
        self.sys, self.state_file = sys_root, state_file
        self.dirs = {}
        for rail in RAILS:
            found = sorted(glob.glob(f"{sys_root}/class/firmware-attributes/*/attributes/{rail}"))
            if found:
                self.dirs[rail] = found[0]
        try:
            with open(state_file) as f:
                self.wanted = int(json.load(f)["watts"])
        except (OSError, ValueError, KeyError, TypeError):
            self.wanted = None          # hasta que alguien pida un valor, no se toca nada
        self.external = False
        self.error = ""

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
        """Escribe los tres límites. Al subir se empieza por el pico y al bajar por el sostenido (sostenido <= pico)."""
        now = self._num("ppt_pl1_spl", "current_value")
        rails = [r for r in RAILS if r in self.dirs]
        if now is not None and watts > now:
            rails.reverse()
        for rail in rails:
            target = self._clamp_rail(rail, watts)
            if self._num(rail, "current_value") == target:
                continue
            with open(f"{self.dirs[rail]}/current_value", "w") as f:
                f.write(str(target))

    def set(self, watts):
        lim = self.limits()
        if lim is None:
            return {"ok": False, "detail": "unsupported"}
        if isinstance(watts, bool) or not isinstance(watts, (int, float)) or not math.isfinite(watts):
            return {"ok": False, "detail": "bad-value"}
        watts = min(lim[1], max(lim[0], round(watts)))
        try:
            self.apply(watts)
        except OSError as e:
            self.error = f"{type(e).__name__}: {e.strerror}"
            return {"ok": False, "detail": "write-failed", "requested_w": watts, "applied_w": self._num("ppt_pl1_spl", "current_value")}
        self.wanted, self.external, self.error = watts, False, ""
        self._save()
        return {"ok": True, "requested_w": watts, "applied_w": self._num("ppt_pl1_spl", "current_value")}

    def release(self):
        self.wanted, self.external = None, False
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
                json.dump({"watts": self.wanted}, f)
            os.replace(tmp, self.state_file)
        except OSError as e:
            self.error = f"no se pudo guardar: {e.strerror}"

    def tick(self, resumed):
        """Tras suspender se vuelve a aplicar. Si otro programa cambia el valor, se avisa y NO se pelea con él."""
        if self.wanted is None:
            return
        if resumed:
            try:
                self.apply(self.wanted)
            except OSError as e:
                self.error = f"{type(e).__name__}: {e.strerror}"
            self.external = False
            return
        now = self._num("ppt_pl1_spl", "current_value")
        self.external = now is not None and now != self.wanted

    def on_ac(self):
        return any(_read(f"{d}/type") == "Mains" and _read(f"{d}/online") == "1" for d in glob.glob(f"{self.sys}/class/power_supply/*"))

    def draw_w(self):
        for d in glob.glob(f"{self.sys}/class/hwmon/hwmon*"):
            if _read(f"{d}/name") == "amdgpu":
                raw = _read(f"{d}/power1_average") or _read(f"{d}/power1_input")
                if raw.isdigit():
                    return round(int(raw) / 1e6, 1)
        return None

    def state(self):
        lim = self.limits()
        if lim is None:
            return {"ok": True, "supported": False}
        clamp = lambda w: min(lim[1], max(lim[0], w))       # noqa: E731
        now = self._num("ppt_pl1_spl", "current_value")
        return {"ok": True, "supported": True, "min": lim[0], "max": lim[1], "applied_w": now,
                "watts": self.wanted if self.wanted is not None else now, "on_ac": self.on_ac(), "draw_w": self.draw_w(),
                "presets": {k: clamp(v) for k, v in PRESETS.items()}, "external_change": self.external, "error": self.error}

    def handle(self, line):
        try:
            req = json.loads(line)
            op = req.get("op")
        except (ValueError, AttributeError):
            return {"ok": False, "detail": "bad-request"}
        if op == "state":
            return self.state()
        if op == "set":
            return self.set(req.get("watts"))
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
