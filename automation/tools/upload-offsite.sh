#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
archive=${1:?Indica el nombre del archivo xyz-state-...tar.gz}
[[ "$archive" =~ ^xyz-state-[0-9]{8}T[0-9]{6}Z\.tar\.gz$ ]] || exit 1
[ -s offsite/rclone.conf ] && [ -s offsite/recipient.txt ] || { echo 'Falta configurar Google Drive y el destinatario de cifrado.' >&2; exit 1; }
for attempt in 1 2 3; do
  if docker compose run --rm -T --no-deps --user 0:0 --entrypoint node \
    -v "$PWD/offsite:/run/xyz-offsite" -v "$PWD/backups:/backup-input:ro" \
    automation /opt/xyz/runtime/offsite-backup.mjs "$archive"; then
    exit 0
  fi
  if [ "$attempt" -lt 3 ]; then
    echo "Drive no ha confirmado la copia; reintento $((attempt + 1))/3 en 20 segundos." >&2
    sleep 20
  fi
done
exit 1
