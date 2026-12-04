#!/usr/bin/env bash
# Run on the VPS only: sudo bash tools/bootstrap-ubuntu.sh
set -euo pipefail
if [ "$(uname -s)" != Linux ]; then
  echo 'Este script solo se ejecuta en el servidor Linux; no instala nada en macOS.' >&2
  exit 1
fi
if [ "$(id -u)" != 0 ]; then
  echo 'Ejecuta con sudo en el servidor Ubuntu.' >&2
  exit 1
fi
. /etc/os-release
if [ "${ID:-}" != ubuntu ] || [ "${VERSION_ID:-}" != 24.04 ]; then
  echo 'Preparado para Ubuntu 24.04 LTS. No se ha modificado el sistema.' >&2
  exit 1
fi
if ! command -v docker >/dev/null; then
  for package in docker.io docker-compose docker-compose-v2 podman-docker containerd runc; do
    if dpkg-query -W -f='${Status}' "$package" 2>/dev/null | grep -q 'install ok installed'; then
      echo "Ya existe $package. Revisa la instalación existente antes de cambiarla." >&2
      exit 1
    fi
  done
  apt-get update
  apt-get install -y ca-certificates curl
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  cat > /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: noble
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker
docker version --format '{{.Server.Version}}'
docker compose version
echo 'Host preparado. Aún no se ha iniciado ni activado XYZ Games.'
echo 'Desde el directorio automation: sudo ./xyz start'
