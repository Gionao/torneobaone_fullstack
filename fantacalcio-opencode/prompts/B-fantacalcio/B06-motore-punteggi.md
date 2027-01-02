# Prompt B06 — Motore dei punteggi, sostituzioni e ricalcolo automatico

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (**sezioni 6 e 7, con attenzione**). Presupposto: B01–B05 completati.

## Obiettivo
Calcolare i punti di ogni fanta squadra per serata, in modo corretto, ricalcolabile e veloce, con aggiornamento automatico a ogni evento o voto.

## Cosa fare
1. **Motore puro** (nessun accesso al DB) in `modules/fanta/engine/`:
   - `puntiGiocatorePartita({ voto, eventi, punteggi })` → `{ gioco: boolean, punti, dettaglio[] }`. Senza voto → `gioco = false`. Eventi senza `id_giocatore` ignorati.
   - `risolviFormazione({ titolari, riserve, datiGiocatori })` dove per ogni giocatore si conosce: `is_portiere`, punti della serata, `haVoto`, `squadraHaFinito` (tutte le partite della sua squadra nella serata sono `giocata = TRUE` oppure non gioca). Implementa **esattamente** la sezione 7 della spec: titolare s.v. **definitivo** se senza voto e squadra conclusa; sostituzione per ruolo compatibile con la prima riserva per priorità che ha un voto e non è già entrata; altrimenti 0; titolari "in attesa" valgono 0 provvisori senza sostituzione.
   - `puntiSquadraSerata(...)` → `{ punti, definitivo, dettaglio: [{ giocatore, stato: 'titolare'|'sostituto'|'sv'|'in_attesa', punti, sostituito? }] }`; `definitivo` = tutte le partite della serata concluse.
   - **Test tabellari abbondanti** (almeno 25 casi): portiere titolare s.v. con riserva portiere / senza riserva portiere; due titolari s.v. e una sola riserva valida; riserva senza voto; riserva già entrata; giocatore che gioca due partite nella serata; squadra che non gioca la serata; serata non conclusa; formazione mancante; valori di punteggio personalizzati; doppia ammonizione; evento senza giocatore; decimali (somme a 0,5).
2. **Servizio** `recalc.service.ts`:
   - `ricalcolaPartita(idPartita)`, `ricalcolaSerata(data)`, `ricalcolaTutto(idTorneo)`; `ricalcolaPartita` individua la serata (anche se la data della partita è cambiata: ricalcola la vecchia **e** la nuova) e **solo le fanta squadre coinvolte** (quelle con in formazione almeno un giocatore delle squadre reali della partita, riserve incluse).
   - Caricamento dati **a blocchi** (niente N+1): una query per eventi, una per voti, una per formazioni/slot, una per stato partite; scrittura a `fanta_punteggi_cache` con upsert in una transazione. Obiettivo: 100 fanta squadre × 1 serata in < 500 ms.
   - Coalescenza: se arrivano molte modifiche sulla stessa partita in pochi secondi, esegui un solo ricalcolo (debounce 300 ms, con ricalcolo garantito a fine raffica).
   - Dopo il ricalcolo pubblica via hub SSE: `punteggi_aggiornati` agli utenti interessati (con i soli loro dati), `classifica_aggiornata` a tutti i connessi (senza payload pesante, i client rileggono con throttling).
   - `ricalcolaTutto` è l'implementazione dello stub di B03 (un solo ricalcolo alla volta, stato consultabile).
3. **Hook**: crea `modules/fanta/hooks.ts` con `notificaPartitaCambiata(idPartita)` e `notificaConfigCambiata()`. Chiamali (in `try/catch`, **mai** facendo fallire la scrittura del telecronista; in caso di errore logga e riprova) da: `addEvent`, `removeEvent`, modifica evento (A4), `setResult`, `update` e `remove` di una partita in `admin/partite/partite.controller.ts`; dai voti (B07); dal salvataggio dei punteggi (B03); dalle modifiche a `giocatori` che incidono (ritiro, cambio squadra) e a `squadre` (stato approvazione). Non rifattorizzare il controller oltre le poche righe di chiamata.
4. `GET /api/admin/fanta/squadre/:id/dettaglio?data=` (capability `fanta.admin`): restituisce il dettaglio del calcolo (chi è entrato al posto di chi e perché), per assistenza.
5. Aggiorna `docs/FANTA_SPEC.md` se durante l'implementazione emerge un caso non coperto (segnalalo nel report).

## Criteri di accettazione
Tutti i casi della spec sono coperti da test e passano; un evento inserito aggiorna la cache entro il debounce e genera l'evento SSE; i punti cambiano modificando un valore di punteggio; prestazioni rispettate (misurale e riportale).

## Commit
`feat(fanta): motore dei punteggi con sostituzioni e ricalcolo automatico`
