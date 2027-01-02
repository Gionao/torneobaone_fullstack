# Prompt B07 — Console del telecronista (eventi, voti, chiusura partita) per telefono

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezioni 6 e 11). Presupposto: A1, A4, B06 completati.

## Obiettivo
Uno strumento veloce, usabile con una mano su un telefono durante la partita, per inserire eventi, voti e chiudere la partita.

## Backend
1. Voti in `modules/admin/partite` (stile del modulo): `GET /:id/voti`, `PUT /:id/voti/:idGiocatore` `{ voto }`, `DELETE /:id/voti/:idGiocatore`, `PUT /:id/voti` (inserimento multiplo `[{id_giocatore, voto}]`, atomico). Capability `partite.manage` **o** `partite.voti` (A1). Validazioni: voto tra 1 e 10 a passi di 0,5; giocatore di una delle due squadre della partita; audit con `recordAudit`; hook `notificaPartitaCambiata`. Idempotente (un doppio invio non crea doppioni).
2. `GET /:id/console`: un unico payload per la console: partita, risultato, eventi, voti, giocatori delle due squadre (nome completo per il telecronista, ruolo, `is_portiere`, numero di maglia) e contatori.
3. `PUT /:id/chiudi` (capability `partite.manage`/`partite.risultato`): imposta `giocata = TRUE` riusando `setResult`; restituisce l'elenco dei giocatori **senza voto** e un avviso se il risultato inserito non coincide con il conteggio gol/autoreti degli eventi (solo avviso, non blocco).
4. Concorrenza: due telecronisti sulla stessa partita devono poter lavorare insieme; le scritture sono per singolo evento/voto e la console si riallinea via polling leggero (5 s) o SSE.

## Frontend (`features/admin/partite/console`, route `/admin/partite/:id/console`)
- Mobile-first (360 px): intestazione con squadre e risultato grandi; due schede (casa/ospite); elenco giocatori come **tile grandi** (≥ 48 px) con maglia, nome, portiere evidenziato e icone degli eventi già registrati.
- Tocco sul giocatore → **bottom sheet** con pulsanti grandi: Gol, Autogol, Ammonizione, Doppia ammonizione, Espulsione, MVP, e stepper del **voto** (−/+ 0,5, valori rapidi 5, 6, 6,5, 7).
- Barra fissa in basso: **Annulla ultimo evento** (solo del telecronista stesso, entro 10 minuti), contatore "voti mancanti", pulsante **Concludi partita** con riepilogo (giocatori senza voto, risultato vs eventi) e conferma.
- Feedback immediato (vibrazione leggera se supportata, toast), stato di salvataggio per ogni azione e **coda di retry** se la rete cade (indicatore "non salvato" e reinvio automatico; niente perdita di dati).
- Modalità "Voti a fine partita": lista con stepper per tutti i giocatori, salva tutto in un colpo.
- La home del telecronista (`adminHomeGuard`) porta alla lista partite con accesso diretto alla console; il telecronista **non** vede creazione/eliminazione partite.
- Dopo la chiusura i voti e gli eventi restano correggibili (con audit).

## Test
API: permessi (telecronista sì, altri no), validazioni, idempotenza, audit, hook chiamato. Frontend: spec del servizio di coda/retry e del componente di voto (stepper, limiti 1–10).

## Criteri di accettazione
Un telecronista, con un utente di prova, inserisce gol, cartellini, MVP e voti da telefono in pochi tocchi; ogni azione genera il ricalcolo; niente dati persi con rete instabile; build e test verdi.

## Commit
`feat(fanta): console telecronista mobile per eventi, voti e chiusura partita`
