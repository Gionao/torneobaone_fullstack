# Torneo Baone — Backend (Node.js · Express · PostgreSQL · JWT)

Riscrittura del backend PHP/MySQL di `Gionao/torneobaone` come API REST per il frontend Angular
(`torneo-baone-frontend`). Stessa divisione in aree: **public · auth · capitano · admin · pos · archivio**.

## Avvio rapido
```bash
cp .env.example .env          # imposta JWT_ACCESS_SECRET (>= 32 caratteri)
docker compose up -d          # PostgreSQL + Mailpit (SMTP di test su :1025, UI :8025)
npm install
npm run migrate               # db/migrations/*.sql (una volta sola ciascuna)
npm run seed                  # ruoli di settore, fasi, documenti, impostazioni
SUPER_ADMIN_USERNAME=root SUPER_ADMIN_PASSWORD='una-password-lunga' npm run bootstrap:admin
npm run dev                   # http://localhost:8080/api/health
npm test                      # richiede DATABASE_URL su un DB migrato
```

## Auth unificata (`src/modules/auth`)
| Endpoint | Note |
|---|---|
| `POST /api/auth/login` | `{identifier, password}` usa username o email dell'identità canonica. Risponde con `accessToken` + principal (`userId`, ruoli, capability, aree e stato) e imposta il cookie HttpOnly `tb_refresh` |
| `POST /api/auth/refresh` | cookie `tb_refresh` Secure in produzione, `SameSite` configurabile; ruota il refresh token e revoca la famiglia in caso di riuso |
| `POST /api/auth/logout` · `GET /api/auth/me` · `POST /api/auth/change-password` | il cambio password invalida tutte le sessioni (`token_version`) |
| `register-captain`, `verify-email`, `resend-verification`, `forgot-password`, `reset-password` | flussi capitano (token in `token_verifica`, email via nodemailer) |

- **JWT** HS256, vita breve (15 min). Claims minimi: `sub` (ID canonico), `kind` (`staff`|`capitano`|`giocatore`), `tv` (`token_version`). **Non contiene ruoli né capability**: il principal si ricarica dal DB a ogni richiesta, quindi una revoca vale dalla richiesta successiva. `legacyProfileId` è esposto solo per lo staff che usa ancora `admin.id`.
- **Password**: bcrypt. Gli hash PHP `$2y$` esistenti restano validi.
- **Permessi per capability** (`src/config/capabilities.ts`, specchio di `staff_authorization.php`). Middleware: `requireAuth` → `requirePasswordChanged` → `requireArea(area)` → `requireCapability(...)` (any-of; il Super Admin passa sempre).
- Policy assegnazione ruoli in `modules/admin/staff-users/staff-policy.ts` (apicale di settore gestisce solo subordinati; nessuno modifica sé stesso/Super Admin).

## Mappa aree → API
| Area frontend | Prefisso API | Guard di area | Origine PHP |
|---|---|---|---|
| Pubblico | `/api/public/*` | — | root `*.php`, `iscrizione/`, `pos/api/track_order.php` |
| Capitano | `/api/capitano/*` | `requireCaptain` | `capitano/` |
| Amministrazione | `/api/admin/*` | `requireArea('admin')` + capability per route | `admin/`, `telecronista/`, `staff/` |
| POS | `/api/pos/*` | `requireArea('pos')` + capability | `pos/api/*`, `pos/admin/*` |
| Archivio | `/api/archivio/*` | `requireArea('archivio')` + capability | `photo/api`, `photo/upload`, `photo/admin` |

Il telecronista (`partite.limited`) usa `/api/admin/partite` ma senza create/delete.

## Database (PostgreSQL)
`db/migrations` è la conversione di `database/schema_complete.sql` (41 tabelle) più auth e identità unificata; è compatibile con PostgreSQL 18.7:
- `TINYINT(1)` → `BOOLEAN`, `ENUM` → `TEXT + CHECK`, `DATETIME/TIMESTAMP` → `TIMESTAMPTZ`, `JSON` → `JSONB`, `AUTO_INCREMENT` → identity.
- `ON UPDATE CURRENT_TIMESTAMP` → trigger `set_updated_at()`.
- Trigger MySQL riscritti in PL/pgSQL (`0008_triggers.sql`): ultimo Super Admin protetto, massimo 10 giocatori per squadra.
- `staff_security_guard` non serve più (il trigger conta direttamente i Super Admin attivi).
- Esclusi: le tabelle di sola migrazione MySQL e i dati demo (`database_insert*.sql`).
- `utenti.id` è l'identità canonica; `admin`, `capitani` e `giocatori` restano profili collegati. `utenti_ruoli` consente più ruoli e nuovi codici senza capability persistite; le capability sono derivate dal mapping ruolo/settore nel backend.
- Le squadre mantengono gli ID e le FK torneo esistenti. Un capitano può avere una sola squadra attiva per torneo (anche più tornei); i token refresh puntano all'ID canonico e conservano hash, famiglia, sostituzione e revoca.
- Ogni migrazione viene applicata in una transazione. Per verificare i vincoli non banali dopo `npm run migrate`, eseguire `psql "$DATABASE_URL" -f db/verify_0011_auth_identity_constraints.sql`; lo script fa rollback dei dati di prova.

## Struttura
```
db/            migrations/ seeds/
src/
  config/      env, roles, capabilities
  db/          pool (pg), transazioni
  common/      errors, middleware (validate, rate-limit, error-handler), utils
  modules/
    auth/      routes · controller · service · jwt · password · refresh-token · principal.loader · middleware/
    public/ capitano/ admin/ pos/ archivio/    <feature>/{routes,controller,service,repository,schemas}.ts
  shared/      mailer, audit
  scripts/     migrate, seed, bootstrap-super-admin
tests/         unit/ integration/
```

## Stato
- **Implementato e testato**: auth completa (login unico, refresh con rotazione, logout, cambio/reset password, verifica email, registrazione capitano), guard per area/capability, policy ruoli, schema PostgreSQL, migrate/seed/bootstrap, errori e validazione.
- **Stub (501 Not Implemented)**: i controller delle singole feature. Le rotte, i permessi e le capability richieste sono già dichiarati.
