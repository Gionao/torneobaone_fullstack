# Prompt A3 — Il capitano può essere portiere

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezione 3).

## Problema
`giocatori.ruolo` è un enum `Giocatore | Portiere | Capitano` (0003_torneo.sql): un capitano che gioca in porta non può essere marcato `Portiere`. Esiste anche `giocatori.ruolo_roster VARCHAR(20) DEFAULT 'giocatore'` il cui uso non è chiaro. Per il fanta serve sapere con certezza chi è portiere (1–2 portieri in rosa, 1 portiere titolare).

## Obiettivo
Una fonte unica e affidabile per "è portiere", senza rompere i dati e le schermate esistenti.

## Cosa fare
1. Con `grep -rn "ruolo_roster\|'Portiere'\|'Capitano'" backend/src frontend/src` ricostruisci dove sono usati `ruolo` e `ruolo_roster`. Scrivi le conclusioni in `docs/BASELINE.md` (sezione "Ruoli giocatore").
2. Migrazione (prossimo numero libero, atteso `0018_giocatori_flag_portiere.sql`): aggiungi `giocatori.is_portiere BOOLEAN NOT NULL DEFAULT FALSE`; backfill `is_portiere = TRUE` dove `ruolo = 'Portiere'`. Non rimuovere né modificare `ruolo`/`ruolo_roster`.
3. Mantieni `is_portiere` sincronizzato: crea un trigger `BEFORE INSERT OR UPDATE` che imposta `is_portiere = TRUE` quando `ruolo = 'Portiere'` (ma **non** lo azzera quando `ruolo = 'Capitano'`: per il capitano il flag viene scelto esplicitamente).
4. Backend capitano/admin: nei moduli `modules/capitano/giocatori` e `modules/admin/giocatori` aggiungi il campo `is_portiere` a creazione/modifica (zod), e restituiscilo nelle risposte. Regola: per un giocatore con `ruolo = 'Capitano'` il flag è libero; per gli altri è coerente con `ruolo`. Max 2 portieri per squadra **non** è una regola del torneo: non imporla qui.
5. Frontend: nel form giocatore del capitano (`features/capitano/pages/giocatori`) e in `admin/giocatori/giocatore-form` aggiungi un'opzione "Gioca in porta" (checkbox) visibile per il capitano; mostra un'icona/etichetta "Portiere" nelle liste.
6. Aggiorna i modelli TypeScript (`core/models/giocatore.model.ts`, `core/api/giocatori.api.ts`).
7. Test: backfill corretto; capitano con `is_portiere = TRUE`; coerenza trigger; risposte API.

## Criteri di accettazione
Il capitano può essere segnato portiere; tutti i portieri esistenti hanno `is_portiere = TRUE`; nessuna regressione sulle schermate esistenti.

## Commit
`fix: flag is_portiere sui giocatori (capitano portiere)`
