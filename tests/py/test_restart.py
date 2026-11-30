"""El plugin no puede reiniciar Decky: se lo pide al vigilante y, si no está, lo reconoce."""
import ast
import os
import subprocess
import tempfile
from unittest import mock

SRC = open(os.path.join(os.path.dirname(__file__), "..", "..", "main.py"), encoding="utf-8").read()
FN = next(n for n in ast.walk(ast.parse(SRC)) if isinstance(n, ast.FunctionDef) and n.name == "_restart_decky_later")
FN.decorator_list = []


def load(chan_dir):
    ns = {"os": os, "_chan_dir": lambda: chan_dir}
    exec(compile(ast.Module(body=[FN], type_ignores=[]), "main.py", "exec"), ns)
    return ns["_restart_decky_later"]


def done(code):
    return mock.patch.object(subprocess, "run", return_value=subprocess.CompletedProcess([], code))


def test_asks_the_guard():
    with tempfile.TemporaryDirectory() as d, done(0) as run, mock.patch.dict(os.environ, {"LD_LIBRARY_PATH": "/tmp/_MEI"}):
        assert load(d + "/canal")(3) is True
        assert os.path.exists(d + "/canal/reiniciar")
        assert "LD_LIBRARY_PATH" not in run.call_args.kwargs["env"]


def test_without_guard_says_no():
    with tempfile.TemporaryDirectory() as d, done(3):
        assert load(d)(3) is False and not os.listdir(d)


if __name__ == "__main__":
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); print("ok", k)
    print("TODO OK")
