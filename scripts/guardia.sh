#!/usr/bin/env bash
# Instala o quita el vigilante de Decky (scripts/decky_guard.py) como servicio del sistema.
#   ./guardia.sh instalar | quitar | estado
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN=/usr/local/libexec/qam-decky-guard
UNIT=/etc/systemd/system/qam-decky-guard.service
REQUEST="${QAM_REQUEST:-$HOME/homebrew/settings/qam-rail-canal/reiniciar}"

case "${1:-estado}" in
  instalar)
    [[ $EUID -ne 0 ]] || { echo "Ejecútalo sin sudo: ya lo pide él." >&2; exit 1; }
    [[ -f "$HERE/decky_guard.py" ]] || { echo "No encuentro decky_guard.py junto a este script." >&2; exit 1; }
    systemctl cat plugin_loader >/dev/null 2>&1 || { echo "No encuentro el servicio plugin_loader (¿Decky instalado?)." >&2; exit 1; }
    /usr/bin/python3 -I -c 'import ast,sys; ast.parse(open(sys.argv[1]).read())' "$HERE/decky_guard.py"
    mkdir -p "$(dirname "$REQUEST")" 2>/dev/null || true
    sudo mkdir -p "$(dirname "$BIN")"
    sudo install -m 755 -o root -g root "$HERE/decky_guard.py" "$BIN"     # copia de root: nadie más puede cambiar lo que ejecuta
    sudo tee "$UNIT" >/dev/null <<UNITEOF
[Unit]
Description=QAM Rail: vigilante de Decky
After=plugin_loader.service

[Service]
ExecStart=/usr/bin/python3 -I $BIN
Environment=QAM_REQUEST=$REQUEST
Restart=always
RestartSec=10
NoNewPrivileges=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
UNITEOF
    sudo restorecon -F "$BIN" "$UNIT" 2>/dev/null || true
    sudo systemctl daemon-reload
    sudo systemctl enable qam-decky-guard.service
    sudo systemctl restart qam-decky-guard.service
    echo "Instalado."; "$0" estado ;;
  quitar)
    sudo systemctl disable --now qam-decky-guard.service 2>/dev/null || true
    sudo rm -f "$UNIT" "$BIN"
    sudo systemctl daemon-reload
    echo "Quitado." ;;
  estado)
    if [[ -f "$UNIT" ]]; then echo "Servicio: $(systemctl is-active qam-decky-guard.service)"; else echo "Servicio: no instalado"; fi
    /usr/bin/python3 -I "$HERE/decky_guard.py" --estado
    journalctl -u qam-decky-guard.service -n 5 --no-pager 2>/dev/null || true ;;
  *) echo "Uso: $0 [instalar|quitar|estado]" >&2; exit 1 ;;
esac
