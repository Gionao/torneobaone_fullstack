# Guida alla messa online del Fantacalcio

Il sito gira già su un VPS con Docker Compose e Caddy (vedi `DEPLOY.md` del repo). Il fanta **non aggiunge servizi**: stesso `api`, stesso PostgreSQL, stesso Caddy. Cambiano poche cose.

## 1. Variabili da aggiungere al `.env` del server
```
# Scelta della rosa (ISO 8601 con fuso orario)
FANTA_SCELTA_APERTURA=2027-05-01T09:00:00+02:00
FANTA_SCELTA_CHIUSURA=2027-05-20T21:00:00+02:00
FANTA_TZ=Europe/Rome
FANTA_SERATA_CUTOFF_HOUR=5
FANTA_ETA_CONSENSO_DIGITALE=14

# Traffico: per la serata del torneo molti utenti condividono lo stesso IP (Wi-Fi dell'oratorio)
GLOBAL_RATE_LIMIT_PER_MIN=1500
SSE_MAX_CONNECTIONS=600

# Nome dell'organizzatore citato nelle email ai genitori
ORGANIZZATORE_NOME=Parrocchia ...
```
Le date del `.env` valgono finché un admin non le cambia da `/admin/fanta` (quello del database ha la precedenza; "ripristina" torna al `.env`).
Per cambiare una data dal `.env`: modifica il file, poi `docker compose --env-file .env -f docker-compose.yml up -d api`.

Le date di iscrizione delle **squadre** restano quelle già esistenti (`ISCRIZIONI_APERTURA`, `ISCRIZIONI_CHIUSURA`). Ordine consigliato: iscrizioni squadre → approvazione e conformità → **apertura scelta rosa** → chiusura scelta rosa (prima della prima partita) → torneo.

## 2. Aggiornare il server
```bash
cd /opt/torneobaone            # o la cartella dove hai clonato il repo
git pull
nano .env                      # aggiungi le variabili del punto 1
docker compose --env-file .env -f docker-compose.yml up -d --build
docker compose --env-file .env -f docker-compose.yml exec -T api node dist/scripts/migrate.js
docker compose ps && curl -s https://TUO_DOMINIO/api/health
```
**Prima** di migrare fai un backup manuale: `docker compose exec -T db pg_dump -U $POSTGRES_USER $POSTGRES_DB | gzip > backup-prima-fanta.sql.gz`.

## 3. Controlli dopo il deploy
1. Login con un tuo account e comparsa della voce "Fantacalcio" nel selettore area.
2. Stream live: `curl -N -H "Accept: text/event-stream" "https://TUO_DOMINIO/api/fanta/stream?ticket=..."` (il ticket si ottiene dall'app; deve arrivare subito `event: ready` e poi un `: ping` ogni ~20 s). Se gli eventi arrivano a blocchi, controlla il `Caddyfile` (stream escluso da `encode`, `flush_interval -1`).
3. Email: registra un fantallenatore di prova e controlla che arrivino verifica e, per un under 14 di prova, l'email al genitore.
4. Account telecronista: crealo da `/admin` → utenti staff (settore *partite*, ruolo *telecronista*), accedi da un telefono e prova evento + voto.

## 4. Prima di ogni serata
Vedi `docs/CHECKLIST_SERATA.md` (creata dal prompt B12): backup, account telecronisti provati da due telefoni diversi, limiti di traffico, ricalcolo di emergenza da `/admin/fanta`.

## 5. Dopo il torneo
- Ricalcolo finale e esportazione classifica.
- `npm run fanta:anonimizza -- --dry-run`, poi senza `--dry-run` quando l'organizzazione conferma i tempi di conservazione.

## 6. Se qualcosa va storto
- Ricalcolo totale: `/admin/fanta` → Ricalcolo (idempotente).
- Rollback del fanta: `backend/db/rollback/fanta_rollback.sql` (manuale, leggi le avvertenze e ripristina da backup se in dubbio).
- Il resto del sito (iscrizioni, partite, POS, archivio) non dipende dal fanta: se l'area `/fanta` ha problemi le altre aree continuano a funzionare.

## 7. Note sulla privacy (da far validare dalla parrocchia)
Titolare del trattamento: la parrocchia. Under 14: consenso del genitore via email + OTP. Dati raccolti: nome, cognome, nickname, nome squadra, data di nascita, email, password cifrata. Pubblicamente: solo nickname e nome squadra. Le bozze delle informative sono nel prompt B11 e **non sono un parere legale**.
