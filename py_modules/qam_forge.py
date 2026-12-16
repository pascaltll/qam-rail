"""Lee la ficha que publica Forgeinator (~/.local/share/forgeinator/juegos.json). Solo lectura: si falta o está rota, lista vacía.
Contrato v1 en docs/integracion-forgeinator.md."""
import json
import os
import time

MAX_BYTES = 512 * 1024


def path(home: str) -> str:
    return os.path.join(home, ".local", "share", "forgeinator", "juegos.json")


def read(home: str) -> list:
    try:
        p = path(home)
        if os.path.getsize(p) > MAX_BYTES:
            return []
        with open(p, encoding="utf-8") as f:
            data = json.load(f)
        if data.get("v") != 1:
            return []
        out = []
        for g in data.get("games") or []:
            appid, title = g.get("steam_appid"), g.get("title")
            if not isinstance(appid, int) or not isinstance(title, str) or not title.strip():
                continue
            out.append({"appid": appid & 0xFFFFFFFF, "title": title[:120],
                        **{k: str(g.get(k) or "")[:60] for k in ("key", "variant", "kind", "installed_version", "available_version", "state")}})
        return out[:500]
    except (OSError, ValueError, AttributeError, TypeError):
        return []


def channel_app(home: str) -> str:
    """La app que escribió la ficha. Sin canal = la 3.59, que solo existió como dev."""
    try:
        with open(path(home), encoding="utf-8") as f:
            return "forgeinator" if json.load(f).get("channel") == "stable" else "forgeinator-dev"
    except (OSError, ValueError, AttributeError):
        return ""


def request(home: str, key: str) -> str:
    """Deja la petición «abre este juego» y devuelve el id de la app que la atenderá ("" si la clave no vale).
    La app es la del canal que escribió la ficha: así es una versión que entiende la petición."""
    if not str(key).startswith("forgeinator:") or len(key) > 200 or not channel_app(home):
        return ""
    try:
        target = os.path.join(os.path.dirname(path(home)), "abrir.json")
        with open(target + ".tmp", "w", encoding="utf-8") as f:
            json.dump({"v": 1, "key": key, "t": int(time.time())}, f)
        os.replace(target + ".tmp", target)
    except OSError:
        return ""
    return channel_app(home)


def downloads(home: str, app_running: bool) -> list:
    """Descargas anotadas por la app (downloads.json) y por el servicio (service-games.json). Solo lectura.
    Se guardan al empezar y al terminar: el progreso en vivo lo da el servicio, no este archivo."""
    out = []
    for name, source in (("downloads.json", "app"), ("service-games.json", "service")):
        try:
            p = os.path.join(os.path.dirname(path(home)), name)
            if os.path.getsize(p) > MAX_BYTES:
                continue
            with open(p, encoding="utf-8") as f:
                items = json.load(f)
            for d in items[-40:]:
                meta = d.get("meta") or {}
                state = str(d.get("state") or "")
                if source == "app" and state in ("queued", "active") and not app_running:
                    state = "paused"                      # la app se cerró a media descarga
                out.append({"source": source, "title": str(meta.get("title") or d.get("name") or "")[:120], "version": str(meta.get("version") or "")[:60],
                            "state": state, "size": int(d.get("size") or 0), "added": int(d.get("added") or 0), "error": str(d.get("error") or "")[:120]})
        except (OSError, ValueError, AttributeError, TypeError):
            continue
    return out
