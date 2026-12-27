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
chmod 700 "$project/tools/run-backup.sh"
cat > /etc/systemd/system/xyz-games-backup.service <<'UNIT'
[Unit]
Description=XYZ Games daily private backup
After=docker.service

[Service]
Type=oneshot
WorkingDirectory=/opt/xyz-games
ExecStart=/opt/xyz-games/tools/run-backup.sh
UMask=0077
TimeoutStartSec=15min
UNIT
cat > /etc/systemd/system/xyz-games-backup.timer <<'UNIT'
[Unit]
Description=Back up XYZ Games every day at 04:15 Europe/Madrid

[Timer]
OnCalendar=*-*-* 04:15:00 Europe/Madrid
RandomizedDelaySec=5min
Persistent=true
Unit=xyz-games-backup.service

[Install]
WantedBy=timers.target
UNIT
chmod 644 /etc/systemd/system/xyz-games-backup.service /etc/systemd/system/xyz-games-backup.timer
systemd-analyze verify /etc/systemd/system/xyz-games-backup.service /etc/systemd/system/xyz-games-backup.timer
systemctl daemon-reload
systemctl enable --now xyz-games-backup.timer
systemctl list-timers xyz-games-backup.timer --no-pager
