#!/usr/bin/env bash
# Run on the VPS only (Ubuntu 24.04 or Debian 13).
set -euo pipefail
if [ "$(uname -s)" != Linux ]; then
  echo 'Este script solo se ejecuta en el servidor Linux; no instala nada en macOS.' >&2
  exit 1
fi
if [ "$(id -u)" != 0 ]; then
  echo 'Ejecuta con sudo en el servidor Linux.' >&2
  exit 1
fi
. /etc/os-release
case "${ID:-}:${VERSION_ID:-}" in
  ubuntu:24.04) docker_distribution=ubuntu; docker_suite=noble ;;
  debian:13) docker_distribution=debian; docker_suite=trixie ;;
  *) echo 'Preparado para Ubuntu 24.04 LTS o Debian 13. No se ha modificado el sistema.' >&2; exit 1 ;;
esac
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
  curl -fsSL "https://download.docker.com/linux/$docker_distribution/gpg" -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  cat > /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/$docker_distribution
Suites: $docker_suite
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
