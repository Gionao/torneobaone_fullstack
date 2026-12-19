# Torneo Baone — Frontend Angular

Scheletro Angular 19 (standalone components, lazy routes) ricavato dalla repo PHP `Gionao/torneobaone`.

## Aree
| Area | Path | Origine PHP | Guard |
|---|---|---|---|
| Pubblica | `/` | root `*.php`, `iscrizione/`, `pos/stato-ordine` | nessuno |
| Auth unificata | `/auth/*`, `/account/*` | `admin/login`, `capitano/login…`, `pos/login`, `photo/admin/login`, `staff/*` | `guestGuard` / `authGuard` |
| Capitano | `/capitano` | `capitano/` | `authGuard` + `areaGuard` |
| Amministrazione | `/admin` | `admin/` + `telecronista/` (settori torneo + partite) | `areaGuard` + `capabilityGuard` |
| POS | `/pos` | `pos/` | `areaGuard` + `capabilityGuard` |
| Archivio | `/archivio` | `photo/admin`, `photo/upload`, `photo/api` | `areaGuard` + `capabilityGuard` |

## Auth unificata (JWT)
Un solo login e una sola sessione (`core/auth`), due tipi di identità: `staff` (assignments per settore + capability) e `capitano`.
Access token JWT breve tenuto **in memoria** + refresh token opaco in cookie httpOnly (rotazione e rilevamento riuso lato backend, vedi `torneo-baone-backend`). `authTokenInterceptor` aggiunge il Bearer e ritenta una volta dopo `/auth/refresh`.
I guard e i menu ragionano per capability (`core/auth/models/capability.model.ts`), come `includes/staff_authorization.php`.
I controlli lato server restano l'autorità.

## Avvio
```
npm install
npm start   # proxy /api -> http://localhost:8080 = torneo-baone-backend (proxy.conf.json)
```
