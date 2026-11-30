#!/usr/bin/env bash
# Ve el teclado grande SIN la Ally ni instalar nada: genera HTML con el modelo y el CSS reales (tests/kbMaqueta.test.ts) y lo pinta con Firefox headless.
# Uso: scripts/kb_maqueta.sh [carpeta-salida]   (por defecto /tmp/kb-maqueta; deja letras, letras-mayus, letras-bloq, simbolos y mas en .png)
# Usa un perfil propio de Firefox (--no-remote): no toca el Firefox que esté abierto.
set -euo pipefail
OUT="${1:-/tmp/kb-maqueta}"; mkdir -p "$OUT/perfil"
cd "$(dirname "$0")/.."
KB_MAQUETA="$OUT" pnpm -s vitest run tests/kbMaqueta.test.ts >/dev/null
for h in "$OUT"/*.html; do
  n="$(basename "$h" .html)"
  timeout 120 flatpak run --filesystem="$OUT" org.mozilla.firefox --no-remote --profile "$OUT/perfil" --headless \
    --screenshot "$OUT/$n.png" --window-size=1920,1080 "file://$h" >/dev/null 2>&1 || echo "falló $n"
done
ls "$OUT"/*.png
