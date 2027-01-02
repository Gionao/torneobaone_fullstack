# Prompt B05 — Formazioni per serata e blocco automatico

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezioni 4 e 5). Presupposto: B01–B04 completati.

## Obiettivo
Ogni fantallenatore schiera 5 titolari e 3 riserve ordinate per ogni serata, fino al calcio d'inizio della prima partita.

## Cosa fare
1. **Funzione pura** `validaFormazione(rosa, titolari, riserve)` in `domain/formazione.ts`: titolari = 5 distinti, **esattamente 1 portiere tra i titolari**, riserve = 3 distinte con `ordine` 1..3, tutti e 8 distinti e presenti in rosa. Errori strutturati in italiano. Test tabellari.
2. `GET /api/fanta/serate` → elenco serate derivato dal calendario (`partite`) con `data`, `stato` (`aperta|bloccata|conclusa`), `blocco_alle`, numero partite, e per ciascuna se io ho già schierato. `GET /api/fanta/serate/:data` → partite della serata (squadre, orario, risultato, stato) e il mio stato.
3. `GET /api/fanta/formazione/:data`: la mia formazione; se non l'ho ancora salvata, restituisce una **proposta** (copia dell'ultima serata precedente) marcata `proposta: true` senza salvarla. `PUT /api/fanta/formazione/:data` salva (upsert atomico) **solo se la serata non è bloccata** secondo l'orologio del **server**; altrimenti 423 con `blocco_alle`. Gli id ricevuti sono validati contro la rosa.
4. **Materializzazione al blocco**: funzione `materializzaFormazioni(data)` che per ogni fanta squadra con rosa completa e senza formazione copia l'ultima precedente (`creata_automaticamente = TRUE`); se non esiste una precedente non crea nulla. Eseguila (a) in modo pigro prima di ogni calcolo dei punteggi, (b) da uno scheduler leggero in `server.ts` (`setInterval` ogni 30 s, con lock advisory per evitare doppie esecuzioni) che rileva le serate appena bloccate, materializza e pubblica l'evento SSE `serata_bloccata` (hub di A7). Lo scheduler deve essere spegnibile in test.
5. **Visibilità**: `GET /api/fanta/serate/:data/formazioni/:idFantaSquadra` restituisce la formazione altrui **solo a serata bloccata**; prima 403. La mia è sempre visibile a me.
6. Se il calendario cambia dopo che la serata è stata bloccata (partita spostata), **non si riapre**: documentalo nel report e logga un avviso; se la partita si sposta prima del blocco, il blocco si ricalcola automaticamente.

## Test
Vincoli formazione, blocco esatto al secondo (usa un clock iniettabile), formazione altrui nascosta/visibile, copia automatica, scheduler idempotente, serata a cavallo di mezzanotte, modifica del calendario.

## Criteri di accettazione
Nessuna formazione si può modificare dopo il blocco; chi non schiera ha quella precedente; le altrui formazioni si vedono solo dopo il blocco; build e test verdi.

## Commit
`feat(fanta): formazioni per serata, blocco automatico e copia della precedente`
