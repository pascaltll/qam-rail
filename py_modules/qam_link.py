"""Enlace con apps de QAM (Forgeinator 3.17+): crear en caliente un atajo de Steam para un juego y lanzarlo.

Socket UNIX `$XDG_RUNTIME_DIR/qam-rail.sock` (solo el usuario: 0600). Una línea JSON de petición, una de respuesta.
  {"v":1,"op":"ping","request_id":…}                      → {"v":1,"request_id":…,"ok":true,"version":…,"ops":[…]}
  {"v":1,"op":"steam.run_shortcut",…,"game":{key,name,exe,start_dir,launch_options,art,appid?,run_delay_ms}}
                                                          → {"ok":true,"appid":N,"created":bool,"launched":true}
  {"v":1,"op":"steam.add_shortcut",…,"game":{…}}              → igual, sin lanzar (y pone el arte aunque el atajo ya exista)
Steam solo se maneja desde la interfaz: `launch(game)` es quien la avisa y espera su respuesta."""
from __future__ import annotations

import asyncio
import base64
import json
import os

V = 1
OPS = ["ping", "steam.run_shortcut", "steam.add_shortcut"]
MAX_LINE = 64 * 1024
MAX_ART = 8 * 1024 * 1024
ART_KEYS = ("portrait", "banner", "hero", "logo", "icon")


def socket_path(runtime_dir: str | None = None) -> str:
    return os.path.join(runtime_dir or os.environ.get("XDG_RUNTIME_DIR") or f"/run/user/{os.getuid()}", "qam-rail.sock")


def _inside(path: str, root: str) -> bool:
    real, base = os.path.realpath(path), os.path.realpath(root)
    return real == base or real.startswith(base + os.sep)


def _text(v, limit: int) -> str:
    if not isinstance(v, str) or len(v) > limit or any(c in v for c in "\r\n\0"):
        raise ValueError("texto no válido")
    return v


def check_game(raw, home: str) -> dict:
    """Valida el juego pedido. El ejecutable y el arte tienen que estar dentro de la carpeta personal."""
    if not isinstance(raw, dict):
        raise ValueError("falta el juego")
    g = {"key": _text(raw.get("key"), 200), "name": _text(raw.get("name"), 200).strip(), "exe": _text(raw.get("exe"), 1024),
         "launch_options": _text(raw.get("launch_options") or "", 1024)}
    if not g["key"] or not g["name"]:
        raise ValueError("falta el nombre")
    if not os.path.isabs(g["exe"]) or not os.path.isfile(g["exe"]) or not _inside(g["exe"], home):
        raise ValueError("el ejecutable no existe o está fuera de tu carpeta")
    start = _text(raw.get("start_dir") or "", 1024)
    g["start_dir"] = start if start and os.path.isdir(start) and _inside(start, home) else os.path.dirname(g["exe"])
    appid = raw.get("appid")
    g["appid"] = appid if isinstance(appid, int) and 0 < appid < 2**32 else None
    delay = raw.get("run_delay_ms")
    g["run_delay_ms"] = max(0, min(5000, delay)) if isinstance(delay, int) else 0
    art = raw.get("art") if isinstance(raw.get("art"), dict) else {}
    g["art"] = {k: v for k, v in art.items() if k in ART_KEYS and isinstance(v, str) and os.path.isfile(v) and _inside(v, home)}
    # dev.178: colección de Steam para el atajo. Sin el campo (Forgeinator 3.35 o anterior): «Forgeinator», la única app que usa el enlace.
    coll = raw.get("collection", "Forgeinator")
    g["collection"] = _text(coll, 60).strip() if isinstance(coll, str) else ""
    return g


def load_art(art: dict) -> dict:
    out = {}
    for kind, path in art.items():
        try:
            if os.path.getsize(path) > MAX_ART:
                continue
            with open(path, "rb") as fh:
                data = fh.read()
        except OSError:
            continue
        ext = "png" if data[:4] == b"\x89PNG" else "jpg" if data[:2] == b"\xff\xd8" else None
        if ext:
            out[kind] = {"b64": base64.b64encode(data).decode(), "type": ext, "path": path}
    return out


async def handle(msg, home: str, version: str, launch) -> dict:
    if not isinstance(msg, dict) or msg.get("v") != V:
        return {"v": V, "ok": False, "error": "version"}
    reply = {"v": V, "request_id": msg.get("request_id")}
    op = msg.get("op")
    if op == "ping":
        return {**reply, "ok": True, "version": version, "ops": OPS}
    if op not in ("steam.run_shortcut", "steam.add_shortcut"):
        return {**reply, "ok": False, "error": "sin_op"}
    try:
        game = check_game(msg.get("game"), home)
    except ValueError as exc:
        return {**reply, "ok": False, "error": "juego", "detail": str(exc)}
    game["run"] = op == "steam.run_shortcut"   # «add»: crear o refrescar el atajo sin lanzar nada
    return {**reply, **await launch(game)}


async def serve(path: str, home: str, version: str, launch, log=lambda _t: None):
    async def client(reader, writer):
        try:
            line = await asyncio.wait_for(reader.readline(), 5)
            res = await handle(json.loads(line.decode()), home, version, launch)
        except (ValueError, asyncio.TimeoutError, UnicodeDecodeError) as exc:
            res = {"v": V, "ok": False, "error": "peticion", "detail": type(exc).__name__}
        log(f"enlace: {res.get('error') or 'ok'} {res.get('detail', '')}".strip())
        try:
            writer.write((json.dumps(res) + "\n").encode())
            await writer.drain()
        finally:
            writer.close()

    try:
        os.unlink(path)
    except FileNotFoundError:
        pass
    old = os.umask(0o177)
    try:
        return await asyncio.start_unix_server(client, path=path, limit=MAX_LINE)
    finally:
        os.umask(old)
