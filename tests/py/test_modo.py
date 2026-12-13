"""dev.188 · vuelta automática al Modo Juego (py_modules/qam_modo.py)."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "py_modules"))
import qam_modo as m  # noqa: E402


def run(seq):
    g = m.Guard()
    return [t for t, s in seq if g.step(t, s)]


def test_actua_solo_tras_10_s_seguidos():
    assert run([(0, "game"), (3, "desktop"), (9, "desktop"), (13, "desktop"), (16, "desktop")]) == [13]


def test_un_parpadeo_no_cuenta():
    assert run([(0, "game"), (3, "desktop"), (6, "game"), (9, "desktop"), (15, "desktop")]) == []


def test_no_compite_con_steam_arrancando():
    assert run([(0, "desktop"), (20, "desktop")]) == []
    assert run([(0, "game"), (3, "unknown"), (6, "desktop"), (30, "desktop")]) == []


def test_no_insiste_sin_fin():
    g, hits = m.Guard(), 0
    for i in range(10):
        g.step(i * 30, "game")
        g.step(i * 30 + 1, "desktop")
        hits += g.step(i * 30 + 12, "desktop")
    assert hits == m.MAX_TIMES


def test_estado():
    pages = [{"title": "SharedJSContext"}]
    assert m.state(pages, True) == "desktop"
    assert m.state(pages + [{"title": m.GAME_PAGE}], True) == "game"
    assert m.state(pages, False) == "unknown"
    assert m.state([], True) == "unknown"


def test_recarga_una_vez_al_volver():
    g = m.Guard()
    assert [g.returned(s) for s in ("game", "desktop", "unknown", "desktop", "game", "game")] == [False, False, False, False, True, False]


def test_recarga_solo_este_plugin():
    seen = []
    pages = [{"title": "SharedJSContext", "webSocketDebuggerUrl": "ws://x"}]
    assert m.reload_plugin("QAM Rail Dev", pages, lambda url, expr: seen.append(expr) or "ok")
    assert "loader/reload_plugin', \"QAM Rail Dev\"" in seen[0]
    assert not m.reload_plugin("x", [], None)


if __name__ == "__main__":
    for n, f in list(globals().items()):
        if n.startswith("test_"):
            f()
    print("ok")
