#!/usr/bin/env bash
set -euo pipefail
umask 077
[ "$(uname -s)" = Linux ] && [ "$(id -u)" = 0 ] || { echo 'Ejecutar con sudo en el VPS.' >&2; exit 1; }
cd "$(dirname "$0")/.."
install -d -m 700 offsite
image=$(docker compose config --images | head -n 1)
if [ ! -s offsite/recipient.txt ]; then
  if [ ! -s offsite/recovery.key ]; then
    docker run --rm --user 0:0 -v "$PWD/offsite:/run/xyz-offsite" --entrypoint age-keygen "$image" -o /run/xyz-offsite/recovery.key >/dev/null 2>offsite/keygen.log
  fi
  docker run --rm --user 0:0 -v "$PWD/offsite:/run/xyz-offsite:ro" --entrypoint age-keygen "$image" -y /run/xyz-offsite/recovery.key > offsite/recipient.txt
fi
chmod 600 offsite/recipient.txt
echo pending > offsite/auth.status
echo 'Preparada la clave de recuperación. Iniciando autorización de Google Drive con scope drive.file.'
if docker run --rm --network host --user 0:0 -e BROWSER=true \
  -v "$PWD/offsite:/run/xyz-offsite" --entrypoint rclone "$image" \
  config create xyzdrive drive scope drive.file config_is_local true \
  --config /run/xyz-offsite/rclone.conf --no-output >offsite/auth.log 2>&1; then
  chmod 600 offsite/rclone.conf
  echo success > offsite/auth.status
  echo 'Autorización de Google Drive completada; falta verificar la copia y recuperación antes de habilitar el timer externo.'
else
  echo failed > offsite/auth.status
  echo 'No se ha completado la autorización. No se han activado las copias externas.' >&2
  exit 1
fi
