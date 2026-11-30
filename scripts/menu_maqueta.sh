#!/usr/bin/env bash
# Ve el menú de apps y los deslizadores SIN instalar: genera HTML con los componentes reales (tests/menuMaqueta.test.ts) y lo pinta con Firefox headless.
# Uso: scripts/menu_maqueta.sh [carpeta-salida]   (por defecto $TMPDIR/menu-maqueta; deja menu.png y barras.png). Perfil propio de Firefox (--no-remote).
set -euo pipefail
OUT="${1:-${TMPDIR:-/tmp}/menu-maqueta}"; mkdir -p "$OUT/perfil"
cd "$(dirname "$0")/.."
MENU_MAQUETA="$OUT" pnpm -s vitest run tests/menuMaqueta.test.ts >/dev/null
for h in "$OUT"/*.html; do
  n="$(basename "$h" .html)"
  timeout 120 flatpak run --filesystem="$OUT" org.mozilla.firefox --no-remote --profile "$OUT/perfil" --headless \
    --screenshot "$OUT/$n.png" --window-size=500,"${ALTO:-820}" "file://$h" >/dev/null 2>&1 || echo "falló $n"
done
ls "$OUT"/*.png
