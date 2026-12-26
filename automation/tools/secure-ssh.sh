#!/usr/bin/env bash
set -euo pipefail
if [ "$(uname -s)" != Linux ] || [ "$(id -u)" != 0 ]; then
  echo 'Ejecutar como root o mediante sudo en el VPS Linux.' >&2
  exit 1
fi
admin_name=xyzadmin
case "${1:-}" in
  create-admin)
    public_key=${2:?Indica el archivo de clave PUBLICA}
    [ -s "$public_key" ] || exit 1
    command -v sudo >/dev/null
    if ! id "$admin_name" >/dev/null 2>&1; then
      useradd --create-home --shell /bin/bash --user-group "$admin_name"
    fi
    usermod -aG sudo "$admin_name"
    install -d -m 700 -o "$admin_name" -g "$admin_name" "/home/$admin_name/.ssh"
    authorized="/home/$admin_name/.ssh/authorized_keys"
    touch "$authorized"
    if ! grep -qxF -- "$(cat "$public_key")" "$authorized"; then
      printf '\n' >> "$authorized"
      cat "$public_key" >> "$authorized"
    fi
    chmod 600 "$authorized"
    chown "$admin_name:$admin_name" "$authorized"
    printf '%s\n' "$admin_name ALL=(ALL:ALL) NOPASSWD: ALL" > /etc/sudoers.d/90-xyz-games-admin
    chmod 440 /etc/sudoers.d/90-xyz-games-admin
    visudo -cf /etc/sudoers.d/90-xyz-games-admin
    echo 'Abre una sesión SSH NUEVA como xyzadmin y comprueba sudo -n id -u antes del siguiente paso.'
    ;;
  harden)
    if [ "${SUDO_USER:-}" != "$admin_name" ]; then
      echo 'Conéctate primero por SSH como xyzadmin y ejecuta este paso con sudo.' >&2
      exit 1
    fi
    config=/etc/ssh/sshd_config.d/00-xyz-games.conf
    mkdir -p /etc/ssh/sshd_config.d
    previous=$(mktemp)
    had_previous=false
    if [ -f "$config" ]; then cp "$config" "$previous"; had_previous=true; fi
    trap 'rm -f "$previous"' EXIT
    cat > "$config" <<'SSH_CONFIG'
PubkeyAuthentication yes
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
SSH_CONFIG
    chmod 644 "$config"
    if ! /usr/sbin/sshd -t; then
      if [ "$had_previous" = true ]; then cp "$previous" "$config"; else rm -f "$config"; fi
      exit 1
    fi
    systemctl reload ssh
    /usr/sbin/sshd -T | awk '$1 ~ /^(permitrootlogin|passwordauthentication|pubkeyauthentication|kbdinteractiveauthentication)$/ {print}'
    echo 'Verifica otra sesión NUEVA como xyzadmin antes de cerrar las conexiones anteriores.'
    ;;
  *) echo 'Uso: secure-ssh.sh create-admin ARCHIVO_PUBLICO | sudo secure-ssh.sh harden' >&2; exit 1 ;;
esac
