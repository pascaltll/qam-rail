import os, sys, tempfile, threading
R = os.path.join(os.path.dirname(__file__), "..", "..")
sys.path[:0] = [os.path.join(R, "service"), os.path.join(R, "py_modules")]
import qam_tdp_client as client
import qam_tdpd as d

T = tempfile.mkdtemp()
def w(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write(str(text))
base = f"{T}/sys/class/firmware-attributes/x/attributes"
for rail, cur, lo, hi in (("ppt_pl1_spl", 10, 7, 25), ("ppt_pl2_sppt", 15, 15, 30), ("ppt_pl3_fppt", 15, 15, 35)):
    for n, v in (("current_value", cur), ("min_value", lo), ("max_value", hi)):
        w(f"{base}/{rail}/{n}", v)
w(f"{T}/sys/class/power_supply/AC0/type", "Mains"); w(f"{T}/sys/class/power_supply/AC0/online", "1")
cur = lambda r: int(open(f"{base}/{r}/current_value").read())

p = d.Power(f"{T}/sys", f"{T}/var/state.json")
assert p.wanted is None; p.tick(True); assert cur("ppt_pl1_spl") == 10, "sin pedir nada no se toca"
assert p.set(18) == {"ok": True, "requested_w": 18, "applied_w": 18} and cur("ppt_pl2_sppt") == 18 and cur("ppt_pl3_fppt") == 18
assert p.set(99)["requested_w"] == 25 and p.set(1)["requested_w"] == 7 and cur("ppt_pl2_sppt") == 15, "respeta el rango de cada límite"
for bad in ("20", None, True, float("nan")):
    assert p.set(bad)["ok"] is False
p.set(12); p.settle = 0; w(f"{base}/ppt_pl1_spl/current_value", 20); p.tick(False)
assert p.external and cur("ppt_pl1_spl") == 20, "cambio ajeno: avisa y no pelea"
p.tick(True); assert cur("ppt_pl1_spl") == 12 and not p.external, "tras suspender se vuelve a aplicar"
assert d.Power(f"{T}/sys", f"{T}/var/state.json").wanted == 12
s = p.state(); assert s["on_ac"] and s["presets"] == {"quiet": 10, "balanced": 15, "turbo": 25}, "con max 25, Máx es 25"
assert p.handle(b"basura")["ok"] is False and p.handle(b'{"op":"rm"}')["detail"] == "unknown-op"

# perfiles por juego
g = d.Power(f"{T}/sys", f"{T}/var/juegos.json"); g.set(15)
assert g.set(22, "123")["ok"] and cur("ppt_pl1_spl") == 22
g.activate(None); assert cur("ppt_pl1_spl") == 15, "al salir vuelve la general"
g.activate("999"); assert cur("ppt_pl1_spl") == 15, "juego sin perfil: la general"
g.activate("123"); assert cur("ppt_pl1_spl") == 22
g.set(12); assert cur("ppt_pl1_spl") == 22 and g.general == 12, "la general no pisa al perfil delante"
s = g.state("123"); assert (s["watts"], s["global_watts"], s["follows_global"]) == (22, 12, False)
g.tick(True); assert cur("ppt_pl1_spl") == 22, "tras suspender, el perfil"
g.forget("123"); assert cur("ppt_pl1_spl") == 12 and g.state("123")["follows_global"]
g.set(20, "123"); assert d.Power(f"{T}/sys", f"{T}/var/juegos.json").games == {"123": {"ac": 20}}
for bad in ("", "a" * 200, "x\ny", 5):
    assert g.set(10, bad)["ok"] is False
w(f"{base}/ppt_pl1_spl/current_value", 10)
h = d.Power(f"{T}/sys", f"{T}/var/solo.json"); h.set(21, "7"); h.activate(None)
assert cur("ppt_pl1_spl") == 10, "sin general fijada, al salir vuelve lo que había"

# cargador y batería
ac = lambda on: w(f"{T}/sys/class/power_supply/AC0/online", int(on))
w(f"{base}/ppt_pl1_spl/max_value", 30)
w(f"{T}/var/viejo.json", '{"watts": 29, "games": {"7": 15}}')
v = d.Power(f"{T}/sys", f"{T}/var/viejo.json")
assert v.general == 29 and v.games == {"7": {"bat": 15, "ac": 15}}, "se lee el formato anterior"
assert v.state()["presets"]["turbo"] == 30, "con cargador, Máx usa el máximo del equipo"
v.tick(False); assert cur("ppt_pl1_spl") == 29, "al arrancar repone lo guardado"
ac(False); v.tick(False); assert cur("ppt_pl1_spl") == 29, "sin juego, al desenchufar no cambia"
v.set(12); assert v.general == 12 and v.state()["presets"]["turbo"] == 25 and v.state()["per_source"] is False
ac(True); v.tick(False); assert cur("ppt_pl1_spl") == 12 and not v.external, "ni al enchufar"
w(f"{base}/ppt_pl1_spl/current_value", 7); v.tick(False); assert cur("ppt_pl1_spl") == 12, "insiste mientras el firmware se asienta"
ac(False); v.activate("7"); v.tick(False); assert cur("ppt_pl1_spl") == 15
v.set(10, "7"); ac(True); v.tick(False); assert cur("ppt_pl1_spl") == 15 and v.games["7"] == {"bat": 10, "ac": 15}
ac(True); w(f"{base}/ppt_pl1_spl/max_value", 25)

w(f"{T}/var/dos.json", '{"watts": {"bat": 15, "ac": 29}}')
assert d.Power(f"{T}/sys", f"{T}/var/dos.json").general == 29, "dev.194 -> un valor"

# historial, caducidad del juego, escritura comprobada y perfil del sistema
import contextlib, io
out, now = io.StringIO(), [0.0]
with contextlib.redirect_stdout(out):
    k = d.Power(f"{T}/sys", f"{T}/var/k.json", clock=lambda: now[0])
    k.set(12); k.set(20, "55"); assert cur("ppt_pl1_spl") == 20
    now[0] = 100; k.activate("55"); now[0] = 200; k.tick(False); assert k.active == "55", "con latido sigue"
    now[0] = 300; k.tick(False); assert k.active is None and cur("ppt_pl1_spl") == 12, "sin latido caduca"
    k.settle = 0
    w(f"{T}/sys/firmware/acpi/platform_profile", "performance"); w(f"{base}/ppt_pl1_spl/current_value", 25)
    k.tick(False); assert cur("ppt_pl1_spl") == 12 and not k.external, "cambio de perfil: se repone"
    real = k._put
    def falla(rail, watts):
        if rail == "ppt_pl2_sppt" and watts == 18:
            return                      # el firmware lo ignora
        real(rail, watts)
    k._put = falla
    before = [cur(r) for r in d.RAILS]
    r = k.set(18); assert r["ok"] is False and [cur(x) for x in d.RAILS] == before and k.general == 12, "se deshace"
    k._put = real
for text in ("pedido 12 W como general", "para el juego '55'", "se da por cerrado", "perfil del sistema performance", "fallo al escribir 18 W"):
    assert text in out.getvalue(), text

# subidas temporales, petición enorme y vigilancia de los tres límites
now[0] = 0.0
b = d.Power(f"{T}/sys", f"{T}/var/b.json", clock=lambda: now[0]); b.set(8); b.settle = 0
assert b.set_boost(9)["ok"] and cur("ppt_pl1_spl") == 9 and b.general == 8, "no se guarda"
assert d.Power(f"{T}/sys", f"{T}/var/b.json").general == 8
now[0] = 80; b.set_boost(9); now[0] = 150; b.tick(False); assert cur("ppt_pl1_spl") == 9, "renovada sigue"
now[0] = 200; b.tick(False); assert b.boost is None and cur("ppt_pl1_spl") == 8, "caduca sola"
b.set_boost(9); b.set(20); assert b.boost is None and cur("ppt_pl1_spl") == 20, "pedir un valor manda"
b.set_boost(9); assert cur("ppt_pl1_spl") == 20, "nunca baja"; b.set_boost(None); assert cur("ppt_pl1_spl") == 20
b.set(8); b.set_boost(9); b.activate("77"); assert b.boost is None and cur("ppt_pl1_spl") == 8, "al abrir un juego se quita"
huge = int("9" * 300)
assert b.handle('{"op":"set","watts":%d}' % huge)["ok"] is False and b.handle('{"op":"boost","watts":%d}' % huge)["ok"] is False
b.settle = 0; w(f"{base}/ppt_pl3_fppt/current_value", 30); b.tick(False); assert b.external, "cambio en el pico"

sock, stop = f"{T}/sock", threading.Event()
t = threading.Thread(target=d.serve, args=(p, sock, os.getuid(), stop.is_set, 0.05), daemon=True); t.start()
for _ in range(100):
    if os.path.exists(sock): break
    stop.wait(0.02)
assert client.call("set", 16, path=sock)["applied_w"] == 16
assert client.call("state", path=sock)["available"] and client.call("state", path=sock)["watts"] == 16
assert client.call("set", 22, path=sock, game="ns:mi juego")["ok"] and client.call("state", path=sock, game="ns:mi juego")["watts"] == 22
assert client.call("release", path=sock)["ok"] and not os.path.exists(f"{T}/var/state.json")
stop.set(); t.join(2)
assert client.call("state", path=f"{T}/no") == {"available": False}
assert d.Power(f"{T}/vacio", f"{T}/v/s.json").state() == {"ok": True, "supported": False}
print("OK")
