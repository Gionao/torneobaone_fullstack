#!/usr/bin/env bash
set -euo pipefail

# Configura cron e avvia crond in foreground.
# Variabili richieste: POSTGRES_* , S3_* , BACKUP_S3_PREFIX, BACKUP_RETENTION_DAYS, BACKUP_CRON
: "${BACKUP_CRON:=15 2 * * *}"
: "${BACKUP_RETENTION_DAYS:=14}"
: "${BACKUP_S3_PREFIX:=backups/postgres}"
: "${TZ:=Europe/Rome}"

export BACKUP_RETENTION_DAYS BACKUP_S3_PREFIX TZ

echo "[backup] cron=${BACKUP_CRON} retention=${BACKUP_RETENTION_DAYS}d prefix=${BACKUP_S3_PREFIX}"

# Salva env per cron (crond non eredita l'env del container)
printenv | grep -E '^(POSTGRES_|S3_|BACKUP_|TZ|AWS_)' > /etc/backup.env
chmod 600 /etc/backup.env

# Esegui un backup immediato all'avvio (utile per validare la configurazione).
# Commenta la riga seguente se non lo vuoi.
/usr/local/bin/backup.sh || echo "[backup] backup iniziale fallito (verifica credenziali S3/DB)" >&2

# Installa crontab (sourcing env prima dello script)
echo "${BACKUP_CRON} . /etc/backup.env; /usr/local/bin/backup.sh >> /proc/1/fd/1 2>&1" > /etc/crontabs/root
exec crond -f -l 2
