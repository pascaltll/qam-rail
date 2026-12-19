"""Ficha de Forgeinator: lectura defensiva."""
import json, os, sys, tempfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_forge

home = tempfile.mkdtemp()
assert qam_forge.read(home) == []
p = qam_forge.path(home)
os.makedirs(os.path.dirname(p))
for roto in ("{", "[]", '{"v":2,"games":[]}', '{"v":1,"games":[1]}'):
    open(p, "w").write(roto)
    assert qam_forge.read(home) == [], roto
json.dump({"v": 1, "games": [{"steam_appid": -5, "title": "Juego", "variant": "USA", "kind": "recomp", "installed_version": "v1", "state": "ready"},
                             {"steam_appid": "x", "title": "mal"}, {"steam_appid": 3, "title": "  "}]}, open(p, "w"))
assert qam_forge.read(home) == [{"appid": 4294967291, "title": "Juego", "key": "", "variant": "USA", "kind": "recomp", "installed_version": "v1",
                                 "available_version": "", "state": "ready"}]
assert qam_forge.channel_app(home) == "forgeinator-dev"
assert qam_forge.request(home, "../x") == ""
assert qam_forge.request(home, "forgeinator:a") == "forgeinator-dev"
assert json.load(open(os.path.join(os.path.dirname(p), "abrir.json")))["key"] == "forgeinator:a"
json.dump({"v": 1, "channel": "dev", "games": []}, open(p, "w"))
assert qam_forge.request(home, "forgeinator:a") == "forgeinator-dev"
json.dump({"v": 1, "channel": "stable", "games": []}, open(p, "w"))
assert qam_forge.request(home, "forgeinator:a") == "forgeinator"
print("ok")

# Descargas: la app cerrada no puede estar «descargando».
with tempfile.TemporaryDirectory() as home:
    base = os.path.dirname(qam_forge.path(home))
    os.makedirs(base)
    with open(os.path.join(base, "downloads.json"), "w") as f:
        json.dump([{"state": "active", "size": 10, "added": 1, "meta": {"title": "J", "version": "v1"}}], f)
    with open(os.path.join(base, "service-games.json"), "w") as f:
        f.write("{roto")
    assert [d["state"] for d in qam_forge.downloads(home, False)] == ["paused"]
    assert [d["state"] for d in qam_forge.downloads(home, True)] == ["active"]
