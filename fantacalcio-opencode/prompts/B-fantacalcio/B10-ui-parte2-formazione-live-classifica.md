# Prompt B10 — Interfaccia /fanta (parte 2): home, formazione, live, classifiche

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezioni 4–9). Presupposto: A7, B05, B06, B08, B09 completati.

## Cosa fare
1. **Home** `/fanta`: prossima/corrente serata con stato (aperta, "si blocca tra hh:mm:ss", bloccata, conclusa), i miei punti provvisori, la mia posizione, avviso se manca la formazione o la rosa, scorciatoie.
2. **Formazione** `/fanta/formazione/:data`: schermata "campo" semplice con **5 slot titolari** e **3 slot riserva ordinati**; assegnazione con tocco (seleziona slot → scegli dalla rosa), riordino delle riserve con pulsanti su/giù (il trascinamento è opzionale), validazione immediata (1 solo portiere titolare, 5+3), badge "proposta copiata dalla serata precedente", conto alla rovescia al blocco (ora del server), salvataggio con esito chiaro; a serata bloccata vista in sola lettura e accesso alle formazioni degli altri (lista con ricerca per nickname).
3. **Live** `/fanta/live`: si collega con `SseService` (A7) ed è **utilizzabile anche senza SSE** (polling di ripiego). Mostra le partite della serata con risultato, la mia formazione con i **punti di ogni giocatore in tempo reale** (stati: titolare, sostituto entrato per X, s.v., in attesa), timeline degli ultimi eventi dei miei giocatori, etichetta "provvisorio/definitivo", animazione leggera quando cambiano i punti (rispetta `prefers-reduced-motion`). Indicatore di connessione ("in diretta" / "aggiornamento ogni 15 s").
4. **Classifiche** `/fanta/classifica` con schede **Generale** e **Serata** (selettore serata), la mia riga evidenziata e sempre raggiungibile, paginazione/virtual scroll, ricerca per nickname, aggiornamento live con throttling (max 1 ricarico ogni 3 s).
5. **Schede**: `/fanta/squadre/:id` (punti per serata, rosa dopo la chiusura) e dettaglio "perché questi punti" per giocatore.
6. **Regole** `/fanta/regole` (testo dalla spec, in italiano semplice, con esempi numerici) e **Profilo fanta** (cambio nickname/nome squadra finché consentito, **cancellazione account** con conferma e password, spiegazione dei dati trattati).
7. **PWA leggera**: `manifest.webmanifest` con nome, colori e icone del torneo (già in `assets/brand`) per l'"Aggiungi a Home". **Non** aggiungere service worker (rischio di cache di vecchi deploy).
8. Prestazioni: route lazy, `ChangeDetectionStrategy.OnPush` dove il resto del progetto lo usa, immagini leggere; verifica che il bundle della sola area fanta resti contenuto e riportalo.

## Test
Spec dei componenti di formazione (regole e slot) e di Live (riconnessione e fallback polling con SSE simulato); build di produzione.

## Criteri di accettazione
Con dati di prova si può: schierare, vedere il blocco, seguire i punti in diretta, consultare classifiche e cancellare l'account; tutto usabile a 360 px; build e test verdi.

## Commit
`feat(fanta): interfaccia mobile per home, formazione, live e classifiche`
