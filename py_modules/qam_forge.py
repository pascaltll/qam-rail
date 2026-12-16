"""Lee la ficha que publica Forgeinator (~/.local/share/forgeinator/juegos.json). Solo lectura: si falta o está rota, lista vacía.
Contrato v1 en docs/integracion-forgeinator.md."""
import json
import os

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
                        **{k: str(g.get(k) or "")[:60] for k in ("variant", "kind", "installed_version", "state")}})
        return out[:500]
    except (OSError, ValueError, AttributeError, TypeError):
        return []
