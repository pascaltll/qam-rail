"""Enlace con apps: valida lo que llega y habla el protocolo que usa Forgeinator."""
import asyncio
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_link as link  # noqa: E402


def make(home):
    exe = os.path.join(home, "juego.sh")
    open(exe, "w").close()
    png = os.path.join(home, "p.png")
    with open(png, "wb") as fh:
        fh.write(b"\x89PNG....")
    return {"key": "forgeinator:x", "name": "Juego", "exe": exe, "art": {"portrait": png, "logo": "/etc/hostname", "otro": png}, "run_delay_ms": 99999}


def test_check_game():
    with tempfile.TemporaryDirectory() as home:
        g = link.check_game(make(home), home)
        assert g["start_dir"] == home and g["run_delay_ms"] == 5000 and g["appid"] is None
        assert list(g["art"]) == ["portrait"]  # fuera de la carpeta o clave desconocida: fuera
        assert link.load_art(g["art"])["portrait"]["type"] == "png"
        for bad in ({**make(home), "exe": "/bin/sh"}, {**make(home), "name": "a\nb"}, {**make(home), "key": ""}, None):
            try:
                link.check_game(bad, home)
                assert False, bad
            except ValueError:
                pass


def test_socket_roundtrip():
    async def run(home):
        seen, ran = [], []

        async def launch(game):
            seen.append(game["name"])
            ran.append(game["run"])
            return {"ok": True, "appid": 7, "created": True, "launched": True}

        path = os.path.join(home, "s.sock")
        server = await link.serve(path, home, "9.9", launch)
        assert os.stat(path).st_mode & 0o077 == 0

        async def ask(msg):
            r, w = await asyncio.open_unix_connection(path)
            w.write((json.dumps(msg) + "\n").encode())
            out = json.loads(await r.readline())
            w.close()
            return out

        pong = await ask({"v": 1, "op": "ping", "request_id": "a"})
        assert pong["ok"] and pong["request_id"] == "a" and "steam.run_shortcut" in pong["ops"]
        res = await ask({"v": 1, "op": "steam.run_shortcut", "request_id": "b", "game": make(home)})
        assert res["appid"] == 7 and seen == ["Juego"]
        added = await ask({"v": 1, "op": "steam.add_shortcut", "request_id": "c", "game": make(home)})
        assert added["ok"] and ran == [True, False]
        assert (await ask({"v": 1, "op": "borrar"}))["error"] == "sin_op"
        assert (await ask({"v": 2, "op": "ping"}))["error"] == "version"
        server.close()

    with tempfile.TemporaryDirectory() as home:
        asyncio.run(run(home))


if __name__ == "__main__":
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); print("ok", k)
    print("TODO OK")
