# Prompt B08 — Classifiche, dashboard live e API pubblica

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezioni 8 e 9). Presupposto: B05, B06 completati.

## Obiettivo
Esporre classifiche e dati live in modo veloce e con i soli dati ammessi.

## Cosa fare
1. **Funzione pura** `ordinaClassifica(righe)` (punti totali, poi serata migliore, poi seconda migliore, poi nickname; posizioni a pari merito) con test tabellari (parità a 2 e 3, stesse serate, nickname case-insensitive).
2. Endpoint autenticati (`requireFantaAccount`, `fantaLimiter`):
   - `GET /api/fanta/classifica/generale?pagina=&per_pagina=` e `GET /api/fanta/classifica/serata/:data`: posizione, nickname, nome squadra, punti, `provvisorio`; più `mia_posizione`. Solo squadre con rosa completa.
   - `GET /api/fanta/live`: serata corrente (o prossima), partite con risultato/stato, **la mia formazione con i punti per giocatore** (titolare, sostituto, s.v., in attesa), punti squadra provvisori/definitivi, posizione, ultimi eventi significativi dei miei giocatori.
   - `GET /api/fanta/squadre/:id`: profilo di una fanta squadra (nickname, nome squadra, punti per serata; rosa dopo la chiusura; formazioni di serate bloccate).
   - `GET /api/fanta/giocatori/:id/punti`: punti del giocatore per serata/partita (servono a "perché ho fatto questi punti").
3. Endpoint **pubblico** `GET /api/public/fanta/classifica?limit=10` (cache 10 s, `globalLimiter`): **solo** posizione, nickname, nome squadra fanta, punti. Niente altro.
4. Cache in memoria di 2 s per le classifiche (invalidata dal ricalcolo) per proteggere il DB; query su `fanta_punteggi_cache` con indici adeguati (`EXPLAIN` allegato nel report per la classifica generale con 100 squadre × 6 serate).
5. Documenta in `docs/FANTA_SPEC.md` (nuova sezione "Eventi SSE") il catalogo definitivo: `ready`, `punteggi_aggiornati` (payload: serata, punti squadra, variazioni per giocatore), `classifica_aggiornata`, `partita_aggiornata` (risultato/stato), `serata_bloccata`, `config_aggiornata`. Verifica che B05/B06/B07 li pubblichino con questi nomi.

## Test
Ordinamento e parità; permessi; i dati pubblici non contengono email/nomi/ID utente; cache invalidata; integrazione: evento → ricalcolo → classifica cambia.

## Criteri di accettazione
Classifiche corrette e veloci (< 100 ms a caldo); nessun dato personale oltre a nickname e nome squadra; build e test verdi.

## Commit
`feat(fanta): classifiche, dashboard live e endpoint pubblico`
