"""Vigilante de Decky: solo actúa cuando está seguro, con límite, y siempre vuelve a arrancar el servicio."""
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
import decky_guard as g  # noqa: E402

PAGES = [{"title": g.GAME_PAGE, "webSocketDebuggerUrl": "x"}, {"title": "SharedJSContext", "webSocketDebuggerUrl": "ws://127.0.0.1:8080/a"}]


def test_probe():
    assert g.probe(PAGES, lambda *_: "object") == "ok"
    assert g.probe(PAGES, lambda *_: "undefined") == "lost"
    assert g.probe(PAGES, lambda *_: None) == "unknown"
    assert g.probe(PAGES[1:], lambda *_: "undefined") == "unknown"          # sin Modo Juego

    def boom(*_):
        raise OSError("cerrado")
    assert g.probe(PAGES, boom) == "unknown"


def test_only_after_a_while_and_only_if_sure():
    w = g.Guard()
    assert w.step(0, "lost", False, True) == ""
    assert w.step(g.LOST_FOR - 1, "lost", False, True) == ""
    assert w.step(g.LOST_FOR - 0.5, "unknown", False, True) == ""             # una duda reinicia la cuenta
    assert w.step(g.LOST_FOR + 1, "lost", False, True) == ""
    assert w.step(2 * g.LOST_FOR + 1, "lost", False, True) == "decky perdido"
    assert g.Guard().step(999, "lost", False, False) == ""                    # parado a propósito
    w = g.Guard()
    for t in range(0, 500, 3):
        assert w.step(t, "ok", False, True) == ""


def test_grace_and_limit():
    w, t = g.Guard(), 0.0
    for _ in range(g.MAX_RESTARTS):
        w.done(t)
        assert w.step(t + 1, "lost", False, True) == "" and w.lost_since is None   # respiro tras reiniciar
        t += g.GRACE + 1
    assert not w.allowed(t) and w.step(t, "unknown", True, True) == ""
    assert w.step(t + g.WINDOW, "unknown", True, True) == "pedido"


def test_request_file():
    with tempfile.TemporaryDirectory() as d:
        p, victim = os.path.join(d, "reiniciar"), os.path.join(d, "importante")
        assert not g.take_request(p) and not g.take_request("")
        open(p, "w").close()
        assert g.take_request(p) and not os.path.exists(p)
        open(p, "w").close()
        assert not g.take_request(p, os.stat(p).st_mtime + g.REQUEST_TTL + 1) and not os.path.exists(p)
        open(victim, "w").close()
        os.symlink(victim, p)
        g.take_request(p)
        assert os.path.exists(victim) and not os.path.lexists(p)


def test_restart_always_starts():
    calls = []

    def run(cmd, **_):
        calls.append(cmd[1])
        if cmd[1] == "stop":
            raise TimeoutError

    try:
        g.restart(run, lambda _: None, "/no/existe")
    except TimeoutError:
        pass
    assert calls == ["stop", "start"]
    with tempfile.NamedTemporaryFile("r") as kill:
        calls.clear()
        g.restart(lambda cmd, **_: calls.append(cmd[1]), lambda _: None, kill.name)
        assert calls == ["stop", "start"] and kill.read() == "1"


if __name__ == "__main__":
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); print("ok", k)
    print("TODO OK")
