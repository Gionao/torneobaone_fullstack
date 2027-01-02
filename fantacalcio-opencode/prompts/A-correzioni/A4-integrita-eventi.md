# Prompt A4 — Eventi di partita sempre assegnati a un giocatore coerente

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezione 6).

## Problema
In `eventi_partita` (0003_torneo.sql) `id_giocatore` è **nullable** e c'è `nome_libero`. `addEvent` in `backend/src/modules/admin/partite/partite.controller.ts` non controlla che il giocatore esista, appartenga a una delle due squadre della partita, né che `id_squadra` sia coerente. Un evento con solo `nome_libero` non può dare punti al fantacalcio; un evento assegnato alla squadra sbagliata falsa sia la classifica sia i punteggi.

## Obiettivo
Gli eventi nuovi sono sempre validi e assegnati a un giocatore reale; quelli storici incoerenti sono individuabili e correggibili.

## Cosa fare
1. **Prima di scrivere codice** leggi `recalcClassifica` (stesso controller o helper collegato), `features/admin/partite/eventi/eventi.component.ts|html` e `core/models/evento-partita.model.ts`. Stabilisci come il sistema interpreta `id_squadra` per `gol_autorete` (squadra di chi subisce il gol o squadra dell'autore?) e per gli altri tipi. **Non cambiare la semantica esistente**: documentala in `docs/BASELINE.md` ("Semantica eventi") e fai combaciare le nuove validazioni con essa.
2. Validazione in `addEvent` (con `zod` in `partite.schemas.ts` oppure controlli espliciti coerenti con lo stile del file):
   - `id_giocatore` **obbligatorio** per i nuovi eventi (`nome_libero` resta accettato solo se il chiamante ha `partite.manage` **e** passa `forza_nome_libero: true`, caso eccezionale per ospiti non registrati; il fanta lo ignora);
   - il giocatore esiste, non è ritirato, e la sua squadra è `id_squadra_casa` o `id_squadra_osp` della partita (404/400 con messaggio italiano in caso contrario);
   - `id_squadra` coerente con la semantica stabilita al punto 1;
   - `tipo` valido (già presente), `minuto` 0–200 o nullo;
   - **al massimo 1 evento `mvp` per squadra per partita** (409 altrimenti: è un'assunzione, segnalala nel report);
   - non si inseriscono eventi su una partita inesistente (oggi l'errore arriva come violazione FK: gestiscilo con 404).
3. Anti-doppione: blocca (409) un evento identico (stessa partita, giocatore, tipo, minuto) inserito nei 5 secondi precedenti — protegge dal doppio tocco su mobile. Per `gol` ripetuti nello stesso minuto da un giocatore (doppietta rapida) consenti se `forza: true`.
4. Nuovo endpoint `GET /api/admin/partite/eventi-da-correggere` (capability `partite.manage`): lista gli eventi storici con `id_giocatore IS NULL` o con giocatore di una squadra non coinvolta nella partita. Aggiungi nella UI `eventi.component` un avviso "N eventi da correggere" con azione di modifica (nuovo `PUT /:id/eventi/:eventoId` per assegnare il giocatore corretto, con audit via `recordAudit` di A1).
5. Frontend `eventi.component`: il selettore giocatore diventa obbligatorio, filtrato ai giocatori delle due squadre della partita (endpoint già presente o nuovo `GET /:id/giocatori`), con ricerca e ruolo (portiere evidenziato). Rimuovi l'inserimento libero del nome dal flusso standard.
6. Test: rifiuto di evento senza giocatore, con giocatore di altra squadra, con partita inesistente, doppio MVP; accettazione dei casi validi; endpoint "da correggere".

## Vincoli
Nessuna modifica alle righe storiche (le correzioni le fa l'umano dalla UI). Nessun vincolo `NOT NULL` sulla colonna (ci sono dati vecchi).

## Criteri di accettazione
Tutti gli eventi creati dopo questo prompt hanno `id_giocatore` valido e coerente; la classifica del torneo non cambia; test verdi.

## Commit
`fix: validazione eventi partita e correzione eventi storici`
