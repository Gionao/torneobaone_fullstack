#!/usr/bin/env bash
set -euo pipefail

# Setup iniziale VPS Ubuntu 24.04 (idempotente).
# Eseguire come root: sudo bash scripts/server-setup.sh
#
# Cosa fa:
# - aggiornamenti sistema
# - installa Docker Engine + plugin Compose
# - crea utente deploy (non-root) con accesso docker e SSH key
# - configura UFW (solo 22,80,443)
# - installa/configura fail2ban
# - abilita aggiornamenti di sicurezza automatici
# - disabilita login SSH con password (solo chiave)

if [ "${EUID}" -ne 0 ]; then
  echo "Esegui come root: sudo bash scripts/server-setup.sh" >&2
  exit 1
fi

DEPLOY_USER="${DEPLOY_USER:-deploy}"
SSH_PUBKEY="${SSH_PUBKEY:-}"   # opzionale: chiave pubblica da autorizzare

export DEBIAN_FRONTEND=noninteractive

echo "==> Aggiornamento pacchetti"
apt-get update -y
apt-get upgrade -y

echo "==> Pacchetti base"
apt-get install -y ca-certificates curl gnupg ufw fail2ban unattended-upgrades apt-listchanges git

echo "==> Docker Engine (repo ufficiale)"
if [ ! -f /etc/apt/keyrings/docker.asc ]; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
fi

ARCH="$(dpkg --print-architecture)"
CODENAME="$(. /etc/os-release && echo "$VERSION_CODENAME")"
cat > /etc/apt/sources.list.d/docker.list <<EOF
deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${CODENAME} stable
EOF
apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

echo "==> Utente deploy (non-root)"
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
fi
usermod -aG docker "$DEPLOY_USER"

# SSH key per utente deploy
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/${DEPLOY_USER}/.ssh"
touch "/home/${DEPLOY_USER}/.ssh/authorized_keys"
chmod 600 "/home/${DEPLOY_USER}/.ssh/authorized_keys"
chown "$DEPLOY_USER:$DEPLOY_USER" "/home/${DEPLOY_USER}/.ssh/authorized_keys"
if [ -n "$SSH_PUBKEY" ]; then
  if ! grep -Fq "$SSH_PUBKEY" "/home/${DEPLOY_USER}/.ssh/authorized_keys"; then
    echo "$SSH_PUBKEY" >> "/home/${DEPLOY_USER}/.ssh/authorized_keys"
    echo "   chiave SSH aggiunta per ${DEPLOY_USER}"
  fi
else
  echo "   ATTENZIONE: SSH_PUBKEY non fornita. Aggiungi la tua chiave pubblica in /home/${DEPLOY_USER}/.ssh/authorized_keys PRIMA di disabilitare il login password."
fi

echo "==> UFW (firewall)"
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> fail2ban"
cat > /etc/fail2ban/jail.d/sshd.local <<'EOF'
[sshd]
enabled = true
maxretry = 5
findtime = 10m
bantime = 1h
EOF
systemctl enable --now fail2ban
systemctl restart fail2ban

echo "==> Aggiornamenti automatici di sicurezza"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF
systemctl enable --now unattended-upgrades

echo "==> Hardening SSH (solo chiave)"
SSHD_DROPIN="/etc/ssh/sshd_config.d/99-hardening.conf"
cat > "$SSHD_DROPIN" <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
PubkeyAuthentication yes
EOF
# Applica solo se sembra esserci almeno una chiave autorizzata (evita lockout)
if [ -s "/home/${DEPLOY_USER}/.ssh/authorized_keys" ] || [ -s /root/.ssh/authorized_keys ]; then
  sshd -t && systemctl reload ssh
  echo "   SSH hardening applicato."
else
  echo "   ATTENZIONE: nessuna authorized_keys trovata. Hardening SSH scritto ma NON ricaricato."
  echo "   Aggiungi una chiave SSH e poi esegui: sshd -t && systemctl reload ssh"
fi

echo "==> Setup completato"
echo "   - Docker: $(docker --version)"
echo "   - Compose: $(docker compose version)"
echo "   - Utente: ${DEPLOY_USER}"
