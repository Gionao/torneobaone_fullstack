# Prompt B04 — Scelta della rosa di 8 giocatori

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezione 3). Presupposto: B01–B03 completati.

## Obiettivo
API per scegliere e salvare la rosa nella finestra di apertura, con tutte le regole validate sul server.

## Cosa fare
1. **Funzione pura** `validaRosa(giocatori, { selezionabili })` in `modules/fanta/domain/rosa.ts` che restituisce errori strutturati (codice + messaggio italiano): esattamente 8 per la conferma, **1–2 portieri**, **max 3 della stessa squadra reale**, nessun duplicato, tutti selezionabili. Usa `is_portiere` (A3). Supporta anche la validazione "di bozza" (≤ 8, stessi massimali). Test tabellari completi.
2. `GET /api/fanta/giocatori` (`requireFantaAccount`): giocatori **selezionabili** (criteri della spec, sezione 3) con `id`, `nome` + iniziale del cognome, `squadra {id, nome, colore, logo_url}`, `is_portiere`. Filtri `squadra`, `portieri=1`, `q`. Risposta leggera e ordinata; cache in memoria di 30 s invalidata quando cambiano squadre/giocatori. **Nessun altro dato personale** (né email, né data di nascita, né cognome completo).
3. `GET /api/fanta/rosa`: rosa corrente + stato `{ aperta: boolean, apertura, chiusura, secondi_alla_chiusura }` (ora del server).
4. `PUT /api/fanta/rosa` `{ giocatori: number[] }`: consentito solo a finestra aperta (423 con messaggio e date altrimenti). Se la lista ha 8 elementi la valida come rosa completa, altrimenti come bozza. Sostituzione atomica in transazione con lock sulla fanta squadra; il trigger del DB è la rete di sicurezza. Risposta con la rosa e gli eventuali errori per elemento.
5. Dopo la chiusura: `GET /api/fanta/squadre/:id/rosa` restituisce la rosa di qualunque fanta squadra (prima della chiusura 403 per gli altri).
6. **Regola aggiuntiva** (aggiungila a `docs/FANTA_SPEC.md`, sezione 3): a chiusura avvenuta una squadra fanta senza rosa completa **non partecipa** alla classifica; la UI lo segnala e l'utente non può più modificare.
7. Se un giocatore scelto diventa non selezionabile (squadra esclusa, ritirato) dopo la chiusura, **resta in rosa** e verrà trattato come "senza voto" dal motore.

## Test
Vincoli (portieri, massimo per squadra, duplicati, giocatore non selezionabile, giocatore di altra edizione), finestra chiusa/aperta, concorrenza (due PUT contemporanei), dati non personali nelle risposte.

## Criteri di accettazione
Non è possibile salvare una rosa fuori regole né fuori finestra; i dati esposti sono minimi; build e test verdi.

## Commit
`feat(fanta): scelta rosa con validazione server-side`
