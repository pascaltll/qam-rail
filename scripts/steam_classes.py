#!/usr/bin/env python3
"""Tabla de clases de Steam por versión → src/steamClasses.json.

Desde la actualización del 16-12-2026 Steam compila con vite y ya no expone en ejecución las claves con nombre
(`BasicFooter`, `GamepadLibrary`…), aunque siguen en su CSS. El repositorio DeckThemes/CSSLoader-Mappings (MIT) publica,
por versión de Steam, qué clase real tiene cada clave. Este script saca de ahí solo los módulos que usa el plugin.

  python3 scripts/steam_classes.py --version 1797451042 [--branch stable|beta] [--file build.json]

La versión sale de `journalctl`/`~/.local/share/Steam/logs/bootstrap_log.txt` («steam_client_steamdeck_stable … installed version N»).
Hay que repetirlo cuando Steam cambie de versión; lo que ya no case, el plugin lo ignora (las reglas no se aplican)."""
import argparse
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = "https://raw.githubusercontent.com/DeckThemes/CSSLoader-Mappings/main/builds/{branch}/{version}.json"
EXTRA = [["Header", "DashboardBar"], ["BasicFooter", "FooterLegend"], ["ItemOuter", "ItemIcon", "ActiveDot", "Menu"]]
UNIT = re.compile(r"^-?[\d.]+(px|ms|s|%|vh|vw)?$")


def key_sets(home_ts: str) -> list:
    """Los grupos de claves que el plugin busca: PIECES de steamHome.ts y las de franjas y menú."""
    i = home_ts.index("export const PIECES = {") + len("export const PIECES = ")
    j = home_ts.index("\n}", i)
    body = re.sub(r"//[^\n]*", "", home_ts[i:j + 2])
    body = re.sub(r"(\w+):\s*\[", r'"\1": [', body)
    pieces = json.loads(re.sub(r",\s*([\]}])", r"\1", body))
    out, seen = [], set()
    for keys in list(pieces.values()) + EXTRA:
        if tuple(keys) not in seen:
            seen.add(tuple(keys))
            out.append(keys)
    return out


def table(build: dict, sets: list) -> dict:
    """Puro (probado): {«K1|K2»: [módulo, …]} con los módulos del build que traen todas las claves; solo clases, sin medidas."""
    out = {}
    for keys in sets:
        found = []
        for m in build.get("modules", {}).values():
            c = m.get("classes") or {}
            if all(k in c for k in keys):
                found.append({k: v for k, v in c.items() if isinstance(v, str) and not UNIT.match(v)})
        out["|".join(keys)] = found
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--version", required=True)
    ap.add_argument("--branch", default="stable")
    ap.add_argument("--file")
    a = ap.parse_args()
    if a.file:
        build = json.loads(Path(a.file).read_text(encoding="utf-8"))
    else:
        with urllib.request.urlopen(urllib.request.Request(RAW.format(branch=a.branch, version=a.version), headers={"User-Agent": "qam-rail"}), timeout=90) as r:
            build = json.loads(r.read(40_000_000).decode("utf-8"))
    sets = key_sets((ROOT / "src" / "steamHome.ts").read_text(encoding="utf-8"))
    t = table(build, sets)
    missing = [k for k, v in t.items() if not v]
    (ROOT / "src" / "steamClasses.json").write_text(json.dumps({"version": a.version, "branch": a.branch, "sets": t}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"steamClasses.json: versión {a.version}, {len(t)} grupos, sin módulo: {missing or 'ninguno'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
