#!/usr/bin/env bash
set -euo pipefail

# Backup notturno: pg_dump compresso + upload su storage S3 compatibile.
# Richiede: POSTGRES_HOST/PORT/USER/PASSWORD/DB, S3_ENDPOINT/REGION/BUCKET/ACCESS_KEY_ID/SECRET_ACCESS_KEY
# Opzionali: BACKUP_S3_PREFIX (default backups/postgres), BACKUP_RETENTION_DAYS (default 14)

: "${POSTGRES_HOST:?POSTGRES_HOST mancante}"
: "${POSTGRES_PORT:=5432}"
: "${POSTGRES_USER:?POSTGRES_USER mancante}"
: "${POSTGRES_PASSWORD:?POSTGRES_PASSWORD mancante}"
: "${POSTGRES_DB:?POSTGRES_DB mancante}"
: "${S3_ENDPOINT:?S3_ENDPOINT mancante}"
: "${S3_REGION:=auto}"
: "${S3_BUCKET:?S3_BUCKET mancante}"
: "${S3_ACCESS_KEY_ID:?S3_ACCESS_KEY_ID mancante}"
: "${S3_SECRET_ACCESS_KEY:?S3_SECRET_ACCESS_KEY mancante}"
: "${BACKUP_S3_PREFIX:=backups/postgres}"
: "${BACKUP_RETENTION_DAYS:=14}"

export AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY_ID"
export AWS_SECRET_ACCESS_KEY="$S3_SECRET_ACCESS_KEY"
export AWS_DEFAULT_REGION="$S3_REGION"
export PGPASSWORD="$POSTGRES_PASSWORD"

TS="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="torneobaone_${POSTGRES_DB}_${TS}.sql.gz"
TMP="/tmp/${FILE}"
DEST="s3://${S3_BUCKET}/${BACKUP_S3_PREFIX}/${FILE}"

echo "[backup] dump ${POSTGRES_DB}@${POSTGRES_HOST}:${POSTGRES_PORT} -> ${DEST}"
pg_dump -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges --format=plain \
  | gzip -9 > "$TMP"

aws --endpoint-url "$S3_ENDPOINT" s3 cp "$TMP" "$DEST"
rm -f "$TMP"
echo "[backup] upload completato: ${DEST}"

# Retention: elimina backup più vecchi di N giorni (best-effort)
if [[ "$BACKUP_RETENTION_DAYS" =~ ^[0-9]+$ ]] && [ "$BACKUP_RETENTION_DAYS" -gt 0 ]; then
  CUTOFF="$(date -u -d "-${BACKUP_RETENTION_DAYS} days" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || true)"
  if [ -n "$CUTOFF" ]; then
    echo "[backup] retention: elimino oggetti più vecchi di ${BACKUP_RETENTION_DAYS} giorni (cutoff ${CUTOFF})"
    aws --endpoint-url "$S3_ENDPOINT" s3 ls "s3://${S3_BUCKET}/${BACKUP_S3_PREFIX}/" | awk '{print $1" "$2" "$4}' | while read -r d t name; do
      [ -z "${name:-}" ] && continue
      # Confronto lessicografico su timestamp ISO-like del nome file (torneobaone_db_YYYYMMDDTHHMMSSZ.sql.gz)
      ts_part="$(echo "$name" | sed -n 's/.*_\([0-9]\{8\}T[0-9]\{6\}Z\)\.sql\.gz/\1/p')"
      cutoff_part="$(date -u -d "-${BACKUP_RETENTION_DAYS} days" +%Y%m%dT%H%M%SZ)"
      if [ -n "$ts_part" ] && [ "$ts_part" \< "$cutoff_part" ]; then
        echo "[backup] elimino ${name}"
        aws --endpoint-url "$S3_ENDPOINT" s3 rm "s3://${S3_BUCKET}/${BACKUP_S3_PREFIX}/${name}" || true
      fi
    done
  fi
fi

echo "[backup] completato"
