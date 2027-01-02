# Prompt A2 — Limite di 12 giocatori per squadra

Leggi `AGENTS.md`.

## Problema
Il limite è imposto in tre punti e non è quello voluto (12 giocatori per squadra):
- DB: `backend/db/migrations/0008_triggers.sql`, funzione `guard_max_dieci_giocatori()` e trigger `trg_giocatori_max_dieci` → massimo **10** righe in `giocatori` per squadra.
- Backend: `registerCaptainBody` in `backend/src/modules/auth/auth.schemas.ts` → `numero_giocatori_previsto` `.max(9)`.
- Frontend: `features/auth/pages/registrati-capitano/registrati-capitano.component.{ts,html}` → `Validators.max(9)`, `max="9"`, hint "Da 1 a 9", messaggio "tra 1 e 9". Il form admin `admin/squadre/squadra-form` ha `max="20"`.
La semantica attuale sembra essere: `numero_giocatori_previsto` esclude il capitano (9 + capitano = 10). Verificalo leggendo `modules/capitano/giocatori/*` e `modules/admin/squadre/squadre.compliance.ts` (e i relativi test) **prima** di modificare.

## Obiettivo
Una squadra può avere fino a **12 giocatori in tutto** (capitano incluso).

## Cosa fare
1. Conferma la semantica di `numero_giocatori_previsto` e documentala in un commento in `auth.schemas.ts`. Se è "senza capitano", il nuovo massimo è **11**; se include il capitano, è **12**.
2. Nuova migrazione (prossimo numero libero, atteso `0017_limite_dodici_giocatori.sql`): `CREATE OR REPLACE FUNCTION` per il guard con limite 12 (mantieni il lock advisory `pg_advisory_xact_lock(7002, NEW.id_squadra)` e il messaggio d'errore aggiornato a "12"). Non toccare la migrazione 0008 originale. Meglio ancora: rinomina logicamente la funzione solo se il trigger viene ricreato in modo sicuro; in caso contrario lascia il nome e cambia il corpo.
3. Aggiorna `auth.schemas.ts`, il form di registrazione capitano (ts, html, hint, messaggi d'errore) e, se presenti, i messaggi lato capitano (`features/capitano/pages/giocatori`). Centralizza il valore in una costante condivisa lato backend (`config/torneo.ts` o simile, es. `MAX_GIOCATORI_SQUADRA = 12`) e lato frontend (`core/config/app.config.ts`), usata dal trigger solo tramite la migrazione.
4. Se la regola di conformità (`squadre.compliance.ts`) ha limiti/minimi basati sul numero di giocatori, verifica che restino coerenti e aggiorna i test in `tests/unit/squadre-compliance.test.ts`.
5. Test: inserimento del 12° giocatore riuscito, del 13° rifiutato con errore leggibile (non un 500: verifica come `error-handler.ts` traduce `ERRCODE P0001` e, se serve, mappalo a un 400/409 con messaggio in italiano); registrazione capitano con 11 (o 12) accettata, con 12 (o 13) rifiutata.

## Vincoli
Non ridurre limiti di squadre già esistenti; nessuna modifica distruttiva ai dati.

## Criteri di accettazione
Migrazione applicabile su un DB con dati; limite 12 effettivo in DB, API e form; messaggi coerenti; test verdi.

## Commit
`fix: limite squadra portato a 12 giocatori (DB, API, form)`
