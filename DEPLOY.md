# Deploy (produzione) - Torneo Baone

Guida per deploy su un singolo VPS Ubuntu 24.04 (2 vCPU, 4 GB RAM) con Docker Compose.

## Cosa c'è nello stack
- **Caddy**: HTTPS automatico (Let's Encrypt), serve il frontend Angular e fa reverse proxy su `/api/*`.
- **api**: backend Node.js/Express (`backend/`, TypeScript compilato).
- **db**: PostgreSQL 16 (immagine alpine, tag fissato), volume persistente, **non esposto su internet**.
- **backup**: dump notturno compresso (`pg_dump`) caricato su storage S3 compatibile (R2/B2/S3).
- **frontend-init**: container one-shot che copia i file statici Angular nel volume condiviso usato da Caddy.

Struttura repo (monorepo): `frontend/` + `backend/`.

## Assunzioni / note importanti
- **Node**: `>=20` (`backend/package.json` engines). Immagini Docker fissate a `node:22.16.0-alpine3.21`.
- **Angular**: v19, builder `@angular-devkit/build-angular:application`, output reale `dist/torneo-baone-frontend/browser/`.
- **Backend**: entrypoint `dist/server.js` (porta `8080`). Endpoint salute già presente: `GET /api/health` (verifica anche DB con `SELECT 1`). Gestione `SIGTERM/SIGINT` già presente.
- **Migrazioni DB**: runner SQL custom `backend/src/scripts/migrate.ts` (compilato in `dist/scripts/migrate.js`), applica `backend/db/migrations/*.sql` in ordine e traccia in `schema_migrations`. Comando prod: `node dist/scripts/migrate.js`.
- **Frontend → API**: chiamate relative `/api` (proxy in dev). In prod Caddy inoltra `/api/*` al servizio `api`.
- **Media archivio**: il codice attuale salva i file su disco locale (`STORAGE_DIR`, volume `api_storage`). Le variabili S3 sono predisposte in `.env.example`/compose come richiesto, ma **l'integrazione S3 con URL pre-firmati va implementata nel codice** prima di usarla in produzione. Non creare bucket/volumi media pubblici sul server.
- **Test CI**: in questo snapshot ci sono 2 test di integrazione auth pre-esistenti non allineati (vedi verifica); la CI esegue comunque `npm test`.

## Prerequisiti
- VPS Ubuntu 24.04 con IP pubblico.
- Dominio `esempio.it` (o il tuo) con accesso al DNS.
- Repo clonato sul VPS (es. `/opt/torneobaone`).
- Storage S3 compatibile per backup (e futuro media): Cloudflare R2 / Backblaze B2 / AWS S3.

## 1) DNS (da creare prima del primo avvio)
Crea questi record:

| Tipo | Nome | Valore | Note |
|---|---|---|---|
| A | `@` | `<IP_VPS>` | dominio principale |
| A | `www` | `<IP_VPS>` | redirect a dominio principale |

Per IPv6 aggiungi anche `AAAA` se disponibile. Attendi la propagazione DNS prima di avviare Caddy (serve per il certificato Let's Encrypt).

## 2) Setup iniziale VPS
Connettiti come root (prima configurazione) e copia/clona il repo:

```bash
# sul VPS (come root)
apt-get update && apt-get install -y git
git clone <URL_REPO> /opt/torneobaone
cd /opt/torneobaone

# setup server (Docker, ufw, fail2ban, utente deploy, hardening SSH)
SSH_PUBKEY="ssh-ed25519 AAAA... tua-chiave" DEPLOY_USER=deploy bash scripts/server-setup.sh
```

Lo script è idempotente. **Importante:** aggiungi la tua chiave SSH prima che venga ricaricato SSH (lo script lo fa solo se trova una `authorized_keys`).

## 3) Configurazione ambiente
```bash
cd /opt/torneobaone
cp .env.example .env
nano .env
```

Valori da impostare obbligatoriamente:
- `DOMAIN`, `ACME_EMAIL`
- `POSTGRES_PASSWORD` (lunga/casuale)
- `JWT_ACCESS_SECRET` (min 32 caratteri, casuale)
- `S3_*` (per backup; e per media quando l'integrazione sarà attiva)
- `SMTP_*` (email reali)

Permessi consigliati:
```bash
chmod 600 .env
```

## 4) Primo avvio (sito online)
```bash
cd /opt/torneobaone
docker compose --env-file .env -f docker-compose.yml up -d --build

# applica migrazioni
docker compose --env-file .env -f docker-compose.yml exec -T api node dist/scripts/migrate.js

# (opzionale) crea super admin iniziale - imposta SUPER_ADMIN_* in .env temporaneamente
# docker compose --env-file .env -f docker-compose.yml exec -T api node dist/scripts/bootstrap-super-admin.js
```

Verifica:
```bash
docker compose --env-file .env -f docker-compose.yml ps
docker compose --env-file .env -f docker-compose.yml exec -T api curl -fsS http://127.0.0.1:8080/api/health
curl -I https://esempio.it
```

## 5) Backup: esecuzione e ripristino
### Backup automatico
Il servizio `backup` esegue `pg_dump` compresso ogni notte (cron `BACKUP_CRON`, default 02:15) e carica su S3. Retention: `BACKUP_RETENTION_DAYS` (default 14).

### Backup manuale
```bash
docker compose --env-file .env -f docker-compose.yml exec -T backup /usr/local/bin/backup.sh
```

### Elenco backup
```bash
./scripts/restore.sh
```

### Ripristino (con conferma esplicita)
```bash
./scripts/restore.sh torneobaone_torneobaone_YYYYMMDDTHHMMSSZ.sql.gz
```
Lo script chiede conferma (`RESTORE`), ferma l'API, ripristina il dump e riavvia l'API.

## 6) Aggiornare l'app
Deploy manuale:
```bash
cd /opt/torneobaone
bash scripts/deploy.sh
```

`deploy.sh` fa: `git pull --ff-only`, build, `up -d`, attesa DB, migrazioni, prune immagini, healthcheck.

### Deploy automatico (GitHub Actions)
Workflow: `.github/workflows/deploy.yml`.
Configura questi GitHub Secrets:
- `VPS_HOST` (IP/host VPS)
- `VPS_USER` (es. `deploy`)
- `VPS_SSH_KEY` (chiave privata SSH)
- `VPS_PORT` (opzionale, default 22)
- `VPS_PATH` (es. `/opt/torneobaone`)

Al push su `main`: build+test, poi SSH sul VPS e `bash scripts/deploy.sh`.

## 7) Log
```bash
# tutti i servizi
docker compose --env-file .env -f docker-compose.yml logs -f

# solo API / Caddy / DB / backup
docker compose --env-file .env -f docker-compose.yml logs -f api
docker compose --env-file .env -f docker-compose.yml logs -f caddy
docker compose --env-file .env -f docker-compose.yml logs -f db
docker compose --env-file .env -f docker-compose.yml logs -f backup
```

## 8) Ripristino in caso di problemi
- **Deploy rotto**: torna al commit precedente e ridistribuisci:
  ```bash
  git log --oneline -5
  git checkout <commit-precedente>
  docker compose --env-file .env -f docker-compose.yml up -d --build
  ```
- **DB corrotto / dati persi**: ripristina l'ultimo backup con `./scripts/restore.sh <file>`.
- **Certificato HTTPS**: controlla DNS e log Caddy (`logs -f caddy`); i dati ACME sono nel volume `caddy_data`.
- **Spazio disco**: `docker system df`, poi `docker image prune -f` (il deploy lo fa già).
- **Controllo rapido**:
  ```bash
  docker compose --env-file .env -f docker-compose.yml ps
  docker compose --env-file .env -f docker-compose.yml exec -T api curl -fsS http://127.0.0.1:8080/api/health
  ```

## Sviluppo locale
```bash
# stack dev (db+mailpit+api+frontend con hot reload)
docker compose -f docker-compose.dev.yml up --build
```
- Frontend: http://localhost:4200
- API: http://localhost:8080
- Mailpit UI: http://localhost:8025
- Postgres: 127.0.0.1:5432 (solo locale)
