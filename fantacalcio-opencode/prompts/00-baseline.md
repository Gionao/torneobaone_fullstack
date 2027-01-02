# Prompt 00 — Baseline, branch e mappa

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` in radice/`docs`. Poi:

## Obiettivo
Fissare lo stato di partenza prima di toccare codice, così ogni regressione futura è riconoscibile.

## Cosa fare
1. Verifica di essere sul branch `feature/fanta` (creato da `develop`). Se non esiste, crealo.
2. Backend: esegui `npm ci`, `npm run typecheck`, `npm run build`, `npm test`. Se i test di integrazione richiedono un DB, avvia Postgres in locale leggendo `docker-compose.dev.yml` e `backend/docker-compose.yml`, poi `npm run migrate && npm run seed`.
3. Frontend: `npm ci`, `npm run build`. Prova `npm test`; se non c'è un browser disponibile, annotalo.
4. Registra in un nuovo file `docs/BASELINE.md`: versioni di Node/npm, esito di ogni comando, **elenco dei test che falliscono già adesso** (il README di deploy ne cita 2 in `backend/tests/integration/auth.test.ts`) con il motivo, e il numero dell'ultima migrazione applicata (atteso: `0015_unifica_edizioni.sql`).
5. Scrivi in `docs/BASELINE.md` anche una mappa sintetica (max 40 righe) verificata leggendo il codice: dove si trovano login e `principal.loader`, le capability in `config/capabilities.ts`, il controller `admin/partite/partite.controller.ts` (eventi, risultato), il trigger `guard_max_dieci_giocatori` in `db/migrations/0008_triggers.sql`, le rotte frontend in `app.routes.ts`, `core/config/areas.config.ts` e `layouts/private-shell`.
6. Non modificare nessun altro file.

## Criteri di accettazione
- `docs/BASELINE.md` esiste ed è accurato (ogni riga verificata, niente supposizioni).
- Nessun file di codice modificato.

## Commit
`docs: baseline prima del modulo fanta`
