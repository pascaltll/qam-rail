"""El reinicio de Decky no puede dejar plugins vivos ni morir a la mitad."""
import ast
import os
import subprocess
from unittest import mock

SRC = open(os.path.join(os.path.dirname(__file__), "..", "..", "main.py"), encoding="utf-8").read()
FN = next(n for n in ast.walk(ast.parse(SRC)) if isinstance(n, ast.FunctionDef) and n.name == "_restart_decky_later")
FN.decorator_list = []
NS = {"os": os}
exec(compile(ast.Module(body=[FN], type_ignores=[]), "main.py", "exec"), NS)
restart = NS["_restart_decky_later"]


def test_runs_outside_the_service_and_kills_leftovers():
    with mock.patch.object(subprocess, "run") as run, mock.patch.object(subprocess, "Popen") as popen, \
            mock.patch.dict(os.environ, {"LD_LIBRARY_PATH": "/tmp/_MEI"}):
        restart(3)
    argv = run.call_args.args[0]
    assert argv[0] == "systemd-run"
    script = argv[-1]
    assert script.index("stop plugin_loader") < script.index("cgroup.kill") < script.index("start plugin_loader")
    assert "LD_LIBRARY_PATH" not in run.call_args.kwargs["env"]
    popen.assert_not_called()


def test_falls_back_if_systemd_run_fails():
    with mock.patch.object(subprocess, "run", side_effect=subprocess.CalledProcessError(1, "x")), \
            mock.patch.object(subprocess, "Popen") as popen:
        restart(3)
    assert "restart plugin_loader" in popen.call_args.args[0][-1]


if __name__ == "__main__":
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); print("ok", k)
    print("TODO OK")
