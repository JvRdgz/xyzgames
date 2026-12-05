#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
archive=${1:?Indica el nombre del archivo xyz-state-...tar.gz}
[[ "$archive" =~ ^xyz-state-[0-9]{8}T[0-9]{6}Z\.tar\.gz$ ]] || exit 1
[ -s offsite/rclone.conf ] && [ -s offsite/recipient.txt ] || { echo 'Falta configurar Google Drive y el destinatario de cifrado.' >&2; exit 1; }
docker compose run --rm -T --no-deps --user 0:0 --entrypoint node \
  -v "$PWD/offsite:/run/xyz-offsite" -v "$PWD/backups:/backup-input:ro" \
  automation /opt/xyz/runtime/offsite-backup.mjs "$archive"
