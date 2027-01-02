# AGENTS.md — Torneo Baone + modulo Fantacalcio

Questo file va copiato nella **radice del repository** `torneobaone_fullstack`.
Lo legge opencode a ogni sessione. Le regole di gioco complete sono in `docs/FANTA_SPEC.md` (copiare anche quello nel repo).

## 1. Contesto
Sito del torneo parrocchiale (monorepo `frontend/` + `backend/`). Stiamo aggiungendo un **fantacalcio** e correggendo alcuni problemi emersi dall'analisi del codice.
Lingua di prodotto: **italiano** (testi UI, messaggi d'errore, email, commenti utili). Identificatori di dominio in italiano come nel resto del repo (`squadre`, `giocatori`, `partite`, `eventi_partita`); i nuovi moduli usano il prefisso `fanta`.

## 2. Stack e comandi (già verificati nel repo)
- Backend: Node >=20, Express 5, TypeScript (commonjs), PostgreSQL 16 via `pg` (niente ORM), `zod`, `jsonwebtoken`, `nodemailer`, `pino`, test con **vitest** + **supertest**.
  - `cd backend && npm run typecheck && npm run build && npm test`
  - `npm run migrate` applica `backend/db/migrations/*.sql` in ordine alfabetico, una transazione per file, tracciati in `schema_migrations`. **Le migrazioni già applicate non si modificano mai**: si aggiunge un file nuovo (`0016_...`, `0017_...`).
  - `npm run seed` applica `db/seeds/*.sql`. `npm run dev` avvia con tsx watch.
  - I test di integrazione (`backend/tests/integration`) richiedono un DB migrato raggiungibile da `DATABASE_URL`. Leggi `docker-compose.dev.yml` e `backend/docker-compose.yml` per avviare Postgres in locale.
- Frontend: Angular 19, standalone components, route lazy, `@core/...` e `@layouts/...` come alias. `cd frontend && npm run build` (e `npm test` se l'ambiente ha un browser).
- Produzione: Docker Compose + Caddy (`Caddyfile`, `docker-compose.yml`), CI in `.github/workflows/deploy.yml` (typecheck, build, test backend; build frontend).

## 3. Mappa del repo (da rispettare)
Backend `backend/src`:
- `app.ts`, `routes.ts` → router principale: `/api/auth`, `/api/public`, `/api/capitano`, `/api/admin`, `/api/pos`, `/api/archivio`. **Il fantacalcio vive in `/api/fanta`** (nuovo `modules/fanta/`).
- `modules/<area>/<risorsa>/{*.routes,*.controller,*.service,*.repository,*.schemas}.ts` è la struttura standard. Alcuni moduli (es. `admin/partite`) hanno la logica direttamente nel controller: non fare refactor non richiesti.
- `common/errors.ts` (`badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `tooManyRequests`), `common/middleware/{validate,rate-limit,error-handler}.ts`.
- `db/pool.ts` espone `pool`, `query`, `queryOne`, `withTransaction`. Query SQL a mano con parametri `$1..`. **Mai concatenare input nelle query.**
- `config/capabilities.ts` (capability per ruolo staff), `config/roles.ts` (settori e ruoli), `config/env.ts` (variabili validate con zod).
- `modules/auth/*`: identità unificata. Tabella `utenti` + `utenti_ruoli`; profili legacy `admin`, `capitani`, `giocatori` collegati via `id_utente`. `principal.loader.ts` costruisce il principal per `kind` (`staff|capitano|giocatore`), `requireAuth` lo carica su `req.principal`.
- `shared/mailer/mailer.service.ts` per le email.
Frontend `frontend/src/app`: `core/` (auth, api, models, interceptors, config), `layouts/` (`private-shell`, `public-layout`, `auth-layout`), `features/<area>/` (admin, archivio, capitano, giocatore, pos, public, auth), stili in `frontend/src/styles/{brand,components,areas}`.

## 4. Dominio già esistente (non ricostruire)
- Tabelle: `tornei` (edizioni, `attivo`), `fasi`, `squadre` (con `stato_approvazione`, `attiva`, `id_torneo`), `giocatori` (`ruolo` in Giocatore|Portiere|Capitano, `ruolo_roster`, `ritirato_at`, `stato_iscrizione`, `id_utente`), `partite` (`data_ora`, `giocata`, gol), `eventi_partita` (`tipo` in gol, gol_autorete, ammonizione, espulsione, doppia_ammonizione, mvp), `classifica`.
- Iscrizioni capitano/giocatori, inviti (`token_verifica`), consenso minorenni (`genitori`, `autorizzazioni_*`), pagamenti, POS, archivio: **non toccare** se non esplicitamente richiesto.
- Staff: ruolo `telecronista` (settore `partite`), gestito dalla UI esistente `admin/staff-users`.

## 5. Regole di lavoro
1. Branch `feature/fanta` creato da `develop`. Un commit (o pochi) per prompt, messaggio in italiano, prefisso `fanta:` o `fix:`.
2. **Non rompere nulla di esistente.** Prima di modificare un file, leggilo tutto. Prima e dopo ogni prompt: `npm run typecheck`, `npm run build`, `npm test` nel backend e `npm run build` nel frontend. Due test di integrazione auth erano già non allineati prima dei nostri interventi (vedi `DEPLOY.md`): il prompt 00 li registra, non vanno "aggiustati" a caso.
3. Ogni nuova funzione di dominio ha test. La logica di calcolo (punteggi, sostituzioni, vincoli rosa) è in **funzioni pure** testate in `backend/tests/unit`.
4. Sicurezza: validazione `zod` su ogni input, rate limit sugli endpoint pubblici, autorizzazione su ogni endpoint, nessun dato personale nelle risposte pubbliche (solo nickname e nome squadra fanta), nessun segreto nel codice o nei log, nessun dato di minori nei log.
5. Migrazioni: idempotenti dove possibile, con `BEGIN/COMMIT` gestiti dal runner (non scriverli nel file), mai distruttive su dati esistenti. Indica nel commento in testa al file cosa fa e come si annulla.
6. Se una richiesta del prompt contraddice il codice reale, **fermati, spiega la discrepanza e proponi la soluzione più piccola**, poi procedi con quella. Non inventare tabelle o endpoint già esistenti: cerca prima con `grep`.
7. Nessuna nuova dipendenza senza necessità; se serve, motivala nel commit.
8. Frontend: mobile-first (si testa a 360px di larghezza), riusa i componenti e i token di `frontend/src/styles`, accessibilità di base (label, focus, contrasto), stati di caricamento/errore/vuoto in ogni pagina.
9. Alla fine di ogni prompt stampa: file creati/modificati, comandi di verifica eseguiti con esito, decisioni prese, eventuali punti aperti.

## 6. Definition of done (per ogni prompt)
Criteri di accettazione del prompt soddisfatti · typecheck, build e test verdi (tranne i due test noti del punto 2) · nessuna regressione sulle rotte esistenti · migrazioni applicabili da zero e su un DB già popolato · nessun `console.log` di debug · documentazione aggiornata in `docs/FANTA_SPEC.md` se cambia una regola.
