"""Cliente del servicio de TDP (service/qam_tdpd.py). Sin el servicio responde al instante «no disponible»."""
import json
import socket

SOCKET = "/run/qam-tdp/sock"


def call(op, watts=None, path=SOCKET, timeout=1.0, game=None):
    req = {k: v for k, v in (("op", op), ("watts", watts), ("game", game)) if v is not None}
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
            s.settimeout(timeout)
            s.connect(path)
            s.sendall(json.dumps(req).encode() + b"\n")
            res = json.loads(s.makefile("rb").readline(4096))
    except (OSError, ValueError):
        return {"available": False}
    return {"available": True, **res}
