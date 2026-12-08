#!/usr/bin/env bash
set -euo pipefail
if [ "$(uname -s)" != Linux ] || [ "$(id -u)" != 0 ]; then
  echo 'Ejecutar como root solo en el VPS Linux.' >&2
  exit 1
fi
project="$(cd "$(dirname "$0")/.." && pwd)"
if [ "$project" != /opt/xyz-games ]; then
  echo 'El directorio esperado es /opt/xyz-games.' >&2
  exit 1
fi
test -x /usr/local/sbin/xyz-games-health
test -x /usr/bin/python3
chmod 700 "$project/tools/healthchecks-heartbeat.py"
cat > /etc/systemd/system/xyz-games-heartbeat.service <<'UNIT'
[Unit]
Description=XYZ Games healthy-only signal to external Healthchecks monitor
After=network-online.target docker.service
Wants=network-online.target
ConditionPathExists=/opt/xyz-games/offsite/heartbeat.json

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 /opt/xyz-games/tools/healthchecks-heartbeat.py
UMask=0077
TimeoutStartSec=45s
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
UNIT
cat > /etc/systemd/system/xyz-games-heartbeat.timer <<'UNIT'
[Unit]
Description=Check XYZ Games health and send an external heartbeat every minute

[Timer]
OnBootSec=45s
OnUnitActiveSec=60s
AccuracySec=1s
Unit=xyz-games-heartbeat.service

[Install]
WantedBy=timers.target
UNIT
chmod 644 /etc/systemd/system/xyz-games-heartbeat.service /etc/systemd/system/xyz-games-heartbeat.timer
systemd-analyze verify /etc/systemd/system/xyz-games-heartbeat.service /etc/systemd/system/xyz-games-heartbeat.timer
systemctl daemon-reload
if [ ! -f "$project/offsite/heartbeat.json" ]; then
  echo 'Unidades preparadas; pendiente URL privada de Healthchecks. Timer sin activar.'
  exit 0
fi
systemctl enable --now xyz-games-heartbeat.timer
systemctl start xyz-games-heartbeat.service
systemctl list-timers xyz-games-heartbeat.timer --no-pager
