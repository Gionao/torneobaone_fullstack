#!/usr/bin/env bash
set -euo pipefail

# Ripristino backup Postgres da S3 compatibile.
# Uso:
#   ./scripts/restore.sh                 # elenca i backup disponibili
#   ./scripts/restore.sh <nome-file.sql.gz>
#
# Richiede: .env nella root; docker compose disponibile (usa il container "backup" per aws-cli).

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f .env ]; then
  echo "Errore: file .env mancante nella root." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1091
. ./.env
set +a

: "${S3_BUCKET:?S3_BUCKET mancante in .env}"
: "${BACKUP_S3_PREFIX:=backups/postgres}"
: "${POSTGRES_USER:?POSTGRES_USER mancante in .env}"
: "${POSTGRES_DB:?POSTGRES_DB mancante in .env}"

DC=(docker compose --env-file .env -f docker-compose.yml)

if [ "${1:-}" = "" ]; then
  echo "Backup disponibili in s3://${S3_BUCKET}/${BACKUP_S3_PREFIX}/ :"
  "${DC[@]}" run --rm --entrypoint sh backup -lc \
    'aws --endpoint-url "$S3_ENDPOINT" s3 ls "s3://${S3_BUCKET}/${BACKUP_S3_PREFIX}/" | awk "{print \$4}" | sort'
  echo
  echo "Per ripristinare: ./scripts/restore.sh <nome-file.sql.gz>"
  exit 0
fi

FILE="$1"
SRC="s3://${S3_BUCKET}/${BACKUP_S3_PREFIX}/${FILE}"

echo "ATTENZIONE: questo ripristino SOVRASCRIVE il database '${POSTGRES_DB}'."
echo "Sorgente: ${SRC}"
read -r -p "Scrivi RESTORE per confermare: " CONFIRM
if [ "$CONFIRM" != "RESTORE" ]; then
  echo "Annullato."
  exit 1
fi

echo "[restore] download ${SRC}"
"${DC[@]}" run --rm --entrypoint sh backup -lc \
  "aws --endpoint-url \"\$S3_ENDPOINT\" s3 cp \"${SRC}\" /tmp/restore.sql.gz"

# Copia dal container backup non è banale (run --rm). Quindi scarichiamo in un volume/tmp via servizio.
# Approccio più semplice: scarica su stdout e ripristina in pipe.
echo "[restore] ripristino nel container db (streaming)..."
"${DC[@]}" stop api || true

"${DC[@]}" run --rm -T --entrypoint sh backup -lc \
  "aws --endpoint-url \"\$S3_ENDPOINT\" s3 cp \"${SRC}\" - | gunzip -c" \
  | "${DC[@]}" exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1

echo "[restore] riavvio api..."
"${DC[@]}" start api

echo "[restore] completato."
