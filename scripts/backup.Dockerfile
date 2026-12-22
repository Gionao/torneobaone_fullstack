# Immagine backup: pg_dump + aws-cli (S3 compatibile: R2 / B2 / AWS S3)
FROM postgres:16.6-alpine3.20
RUN apk add --no-cache bash aws-cli coreutils gzip findutils tzdata
COPY backup.sh /usr/local/bin/backup.sh
COPY restore.sh /usr/local/bin/restore.sh
COPY backup-entrypoint.sh /usr/local/bin/backup-entrypoint.sh
RUN chmod +x /usr/local/bin/backup.sh /usr/local/bin/restore.sh /usr/local/bin/backup-entrypoint.sh
ENTRYPOINT ["/usr/local/bin/backup-entrypoint.sh"]
