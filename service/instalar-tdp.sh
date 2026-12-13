#!/bin/sh
# Instala o quita el servicio de TDP de QAM Rail.  Uso: sudo sh instalar-tdp.sh [quitar]
set -e
[ "$(id -u)" = 0 ] || { echo "Ejecútalo con sudo."; exit 1; }
AQUI="$(cd "$(dirname "$0")" && pwd)"
if [ "$1" = "quitar" ]; then
    systemctl disable --now qam-tdp.service || true
    rm -f /etc/systemd/system/qam-tdp.service /usr/local/libexec/qam-tdpd.py
    systemctl daemon-reload
    echo "Servicio quitado. La potencia se queda como está."
    exit 0
fi
USUARIO="${SUDO_UID:?ejecútalo con sudo desde tu usuario}"
install -D -m 0755 -o root -g root "$AQUI/qam_tdpd.py" /usr/local/libexec/qam-tdpd.py
sed "s/@UID@/$USUARIO/" "$AQUI/qam-tdp.service" > /etc/systemd/system/qam-tdp.service
systemctl daemon-reload
systemctl enable qam-tdp.service
systemctl restart qam-tdp.service   # al reinstalar, «enable --now» dejaba corriendo la versión anterior
systemctl --no-pager --lines=5 status qam-tdp.service
echo "Instalado. Desactiva el control de TDP en Panel de Control para que no se pisen."
