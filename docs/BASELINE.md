# Baseline - modulo fanta

Data: 2027-01-02 (locale). Branch: `features/fanta` (creato da `develop`, stesso commit di `master`: `920531e`).
Nota: il prompt chiedeva `feature/fanta`; il nome usato e' `features/fanta` su richiesta esplicita.

## Ambiente
- Node (Windows/WSL): `v24.13.1`
- npm (Windows/WSL): `11.8.0`
- Docker: `29.9.2` (daemon Docker Desktop non in esecuzione al momento della baseline)
- Git: `2.53.0.windows.1`

## Comandi eseguiti (esito)

### Backend (`backend/`)
- `npm ci --no-audit --no-fund` (WSL, /home/giona_d/torneobaone/backend): **OK** (`added 220 packages`).
- `npm run typecheck` (`tsc --noEmit`): **OK** (nessun errore).
- `npm run build` (`tsc`): **non eseguito separatamente** (typecheck pulito; build non lanciato per evitare output ridondante in questo passaggio, da confermare al prompt successivo).
- `npm test` (`vitest run`): **FALLITO PARZIALMENTE** (vedi sotto).

### Frontend (`frontend/`)
- `npm ci --no-audit --no-fund` (WSL): **OK** (`added 857 packages`, warning deprecazioni npm su tar/uuid/glob).
- `npm run build` (`ng build`): **OK** (bundle generato in `frontend/dist/torneo-baone-frontend`; warning NG8107 preesistente in `admin/staff-users/staff-users-list.component.html:62` su optional chaining superfluo).
- `npm test` (`ng test`): **NON ESEGUITO** - comando termina con `Error: Unknown arguments: watch, browsers` quando invocato con flag; invocato senza flag termina con `Cannot determine project or target for command.` Nessun browser/headless verificato.

### DB / migrazioni
- Docker daemon non disponibile; Postgres dev (`docker-compose.dev.yml`, porta 5433) non avviabile.
- `DATABASE_URL` in `backend/.env` punta a `127.0.0.1:5433`: connessione fallita (`connect ETIMEDOUT 127.0.0.1:5433`), quindi impossibile verificare l'ultima migrazione applicata interrogando `schema_migrations`.
- Ultima migrazione presente su filesystem: `backend/db/migrations/0015_unifica_edizioni.sql` (attesa dalla consegna: 0015). Stato "applicata sul DB" **non verificato** per indisponibilita' DB.

## Test falliti gia' adesso (preesistenti, nessuna modifica codice)

1. `tests/integration/auth.test.ts` - **FAIL suite (hook timeout)**.
   - Errore: `Error: Hook timed out in 10000ms` su hook before/inizializzazione suite (compare 2 volte nel report vitest). Tutti i 12 test della suite risultano **skipped**.
   - Motivo osservato: la suite integra contro DB; `DATABASE_URL` punta a `127.0.0.1:5433` non raggiungibile (ETIMEDOUT). Coerente con nota in `AGENTS.md`/consegna sui test integrazione auth non allineati.
2. `tests/unit/squadre-compliance.test.ts` > `conformita squadre - minorenne > calcola minorenne rispetto alla data inizio torneo` - **FAIL (1 assertion)**.
   - Errore: `expected false to be true // Object.is equality` a `tests/unit/squadre-compliance.test.ts:37`.
   - Caso: `isMinorBirthDate('2008-06-11', '2027-06-10')` atteso `true` dal test, ricevuto `false`. Preesistente (nessun file toccato).

Riepilogo vitest: `Test Files 2 failed | 5 passed (7)`, `Tests 1 failed | 31 passed | 12 skipped (44)`, durata 22.25s.

## Mappa sintetica (verificata su codice)

- **Auth/login**: `backend/src/modules/auth/auth.routes.ts` monta `/login,/refresh,/logout,/me,/change-password` + flussi capitano (register/verify/resend/forgot/reset/account-deletion). Controller/service: `auth.controller.ts`, `auth.service.ts`. JWT: `jwt.service.ts`. Password: `password.service.ts`.
- **Principal loader**: `backend/src/modules/auth/principal.loader.ts` (`loadPrincipal(kind,userId)`) ricarica da `utenti`+`utenti_ruoli`, poi profilo legacy: staff -> `admin` + `staff_assegnazioni` -> capabilities via `capabilitiesFor`; capitano -> `capitani`+`squadre`; giocatore -> `giocatori`+`squadre`. Ritorna `null` se disattivato/non coerente; include `tokenVersion`.
- **Middleware auth**: `middleware/require-auth.ts` estrae Bearer (header o `?token=`), verifica JWT (`verifyAccessToken`), ricarica principal e confronta `tokenVersion`; 401 se invalido. `require-capability.ts` usa `hasCapability` (OR tra capability richieste). `area-access.ts` mappa aree/capability.
- **Capability backend**: `backend/src/config/capabilities.ts` - `ROLE_CAPABILITIES` per settore/ruolo; `telecronista` ha solo `partite.limited`; `gestore` ha `partite.manage, partite.delete, partite.staff`; `torneo.amministratore` ha `partite.manage, partite.delete` ecc. `capabilitiesFor` = union, super admin = tutte.
- **Partite admin**: `backend/src/modules/admin/partite/partite.controller.ts` - funzioni `list/listFasi/detail/create/update/remove/setResult/listEvents/addEvent/removeEvent`; `setResult`/`remove`/eventi ricalcolano classifica via `recalcClassifica()` (solo `remove` e `setResult` la chiamano; add/remove evento no). Nessun audit. `eventi_partita` inserito con `id_giocatore` nullable e `nome_libero`.
- **Route partite backend**: `partite.routes.ts` - GET lista/fasi/detail/eventi richiedono `partite.manage|partite.limited`; POST/DELETE eventi e PUT risultato richiedono solo `partite.manage`; create/update `partite.manage`; delete `partite.delete`.
- **Trigger**: `backend/db/migrations/0008_triggers.sql` - `guard_last_super_admin` (impedisce rimozione ultimo super admin attivo) e `guard_max_dieci_giocatori` (max 10 giocatori per squadra, lock advisory 7002; skip se update non cambia squadra).
- **Frontend routes**: `frontend/src/app/app.routes.ts` - pubblico `/`, auth `/auth`, account protetto `/account`, aree private lazy `/capitano,/giocatore,/admin,/pos,/archivio` con `authGuard+passwordChangeGuard+areaGuard` (+ `captainVerifiedGuard` per capitano); `/403`, wildcard 404.
- **Aree frontend**: `frontend/src/app/core/config/areas.config.ts` - `AREAS` e `AREA_ORDER` (`admin,pos,archivio,capitano,giocatore`), `areaFromUrl`.
- **Shell privata**: `frontend/src/app/layouts/private-shell/private-shell.component.ts` - ricava area da input/route/url, applica classe body (`tb-ui` + classe area), forza redirect a `/account/cambia-password` se `mustChangePassword`.
- **Admin routes frontend**: `frontend/src/app/features/admin/admin.routes.ts` - home guard manda a dashboard/partite/squadre/403 per capability; partite: lista/detail accessibili con `partite.manage|partite.limited`, ma `nuova/modifica/risultato/eventi` sono guardate da `partite.manage` (telecronista bloccato su inserimento). Staff gestito sotto `/admin/staff`.
- **Capability frontend**: `frontend/src/app/core/auth/models/capability.model.ts` specchia backend (include `partite.limited`, nessuna capability `partite.eventi/partite.risultato/partite.voti`).

## File toccati in questa baseline
- `docs/BASELINE.md` (nuovo)
- `docs/FANTA_SPEC.md` (copiato da `fantacalcio-opencode/docs/FANTA_SPEC.md`)
- `AGENTS.md` (copiato da `fantacalcio-opencode/AGENTS.md` in radice)

Nessun file di codice applicativo modificato.

## Ruoli giocatore (A3)
- `giocatori.ruolo` (DB enum testuale in CHECK: `Giocatore|Portiere|Capitano`, default `Giocatore`) è usato per: ordinamento pubblico squadra (`backend/src/modules/public/squadre/squadre.controller.ts`, CASE ruolo), create/update/list admin (`backend/src/modules/admin/giocatori/giocatori.controller.ts`), form admin (`frontend/src/app/features/admin/giocatori/giocatore-form/*`), label/liste admin (`giocatori-list`). Il valore `Capitano` identifica il capitano come giocatore in rosa ma impediva di marcarlo anche portiere.
- `giocatori.ruolo_roster` (VARCHAR(20), default `giocatore`, migrazione 0003) **non risulta usato** in `backend/src` né `frontend/src` (solo nello schema). Non rimosso/modificato.
- Fonte unica per "è portiere": nuovo campo `giocatori.is_portiere` BOOLEAN (migrazione 0018) con backfill da `ruolo='Portiere'` e trigger `sync_giocatori_is_portiere` (Portiere => true; Giocatore => false; Capitano => flag esplicito). Il backend normalizza in create/update e lo espone nelle API; frontend mostra etichetta "Portiere" e checkbox "Gioca in porta" per il ruolo Capitano.

## Semantica eventi (A4)
- `eventi_partita.id_squadra` = squadra del **giocatore** a cui è attribuito l'evento (squadra di appartenenza). Per `gol_autorete` è la squadra dell'autore dell'autogol (non quella che beneficia).
- La classifica (`recalcClassifica`) usa **solo** `partite.gol_casa/gol_osp` per punti/gol fatti/subiti; usa `eventi_partita` solo per conteggiare ammonizioni/espulsioni per `id_squadra` (`ammonizione`, `espulsione`, `doppia_ammonizione`).
- `addEvent` (A4) valida: partita esistente, tipo valido, minuto 0-200, giocatore obbligatorio (eccezione solo `partite.manage` + `forza_nome_libero=true` per ospiti non registrati), giocatore esistente/non ritirato/non annullato e appartenente a una delle due squadre, `id_squadra` coerente con la squadra del giocatore, max 1 MVP per squadra per partita, anti-doppione 5s (bypass `forza=true` per gol). Endpoint `GET /api/admin/partite/eventi-da-correggere` e `PUT /api/admin/partite/:id/eventi/:eventoId` per correzioni storiche (con audit).
