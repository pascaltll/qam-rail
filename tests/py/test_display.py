import sys, tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "py_modules"))
import qam_display as d

# El caso medido el 30-nov: tele en DP-2 y pantalla de la Ally apagada.
tv = [("DP-1", False, False), ("DP-2", True, True), ("eDP-1", True, False), ("Writeback-1", False, False)]
assert d.summarize(tv) == {"external": True, "internal": False}
assert d.summarize([("DP-2", False, False), ("eDP-1", True, True)]) == {"external": False, "internal": True}
assert d.summarize([("HDMI-A-1", True, True), ("eDP-1", True, True)]) == {"external": True, "internal": True}
# Conectada pero apagada: no se está usando.
assert d.summarize([("DP-2", True, False), ("eDP-1", True, True)]) == {"external": False, "internal": True}

assert d.parse_vrr_capable("GAMESCOPE_VRR_CAPABLE(CARDINAL) = 0\n") is False
assert d.parse_vrr_capable("GAMESCOPE_VRR_CAPABLE(CARDINAL) = 1\n") is True
assert d.parse_vrr_capable("GAMESCOPE_VRR_CAPABLE:  not found.\n") is None

with tempfile.TemporaryDirectory() as t:
    c = Path(t) / "card1-DP-2"
    c.mkdir()
    (c / "status").write_text("connected\n")
    (c / "enabled").write_text("enabled\n")
    assert d.connectors(t) == [("DP-2", True, True)]
print("ok")
