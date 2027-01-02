# Prompt B09 — Interfaccia /fanta (parte 1): shell, registrazione, rosa

Leggi `AGENTS.md`, `docs/FANTA_SPEC.md` (sezioni 1, 3, 10) e gli stili in `frontend/src/styles`. Presupposto: A6, B02, B04 completati.

## Obiettivo
Le pagine con cui un utente si registra, attiva il fanta e sceglie gli 8 giocatori, **pensate per il telefono** e coerenti con grafica e componenti del sito.

## Cosa fare
1. **Shell dell'area** `features/fanta/fanta.routes.ts` con `PrivateShellComponent` (`shell: 'fanta'`): su mobile **barra di navigazione inferiore** con Home, Rosa, Formazione, Live, Classifica; su desktop menu laterale/alto come le altre aree. Stile in `frontend/src/styles/areas/_fanta.scss` (importato da `styles.scss`), riusando token e componenti esistenti. Guard: `authGuard, passwordChangeGuard, areaGuard` + nuovo `fantaEmailVerifiedGuard` (se l'email non è verificata, pagina dedicata con "Reinvia email").
2. **Pagine pubbliche** (layout `auth-layout`): `/auth/registrati-fanta` (form con nome, cognome, nickname con controllo disponibilità in tempo reale, nome squadra, data di nascita, email, password, accettazioni con link a privacy e regolamento; se l'età risultante è < 14 mostra subito un testo chiaro "Serve il consenso di un genitore" e poi la schermata "Abbiamo scritto a tuo genitore"), `/auth/conferma-genitore` (token dal link + campo OTP a 6 cifre, esiti chiari), verifica email riusando la pagina esistente se possibile.
3. **Attivazione da account esistente**: pagina/modale "Attiva il Fantacalcio" raggiungibile dal selettore area e dal profilo per capitani, giocatori e staff (nickname, nome squadra, accettazioni, eventuale data di nascita), che chiama `/api/fanta/account/activate`.
4. **Pagina Rosa** `/fanta/rosa`: conto alla rovescia verso la chiusura (ora del server), contatori sempre visibili ("5/8 · Portieri 1/2"), elenco giocatori selezionabili con **ricerca, filtro per squadra, filtro portieri**, tile grandi con nome, squadra (colore) e ruolo; le scelte non valide sono disabilitate con il motivo ("Hai già 3 giocatori di questa squadra"); barra fissa in basso con "Salva rosa"; stato bozza/completa; a finestra chiusa vista in sola lettura con la rosa e il messaggio "Rosa bloccata". Gestisci lo stato "scelta non ancora aperta" con data di apertura.
5. Servizi API tipizzati in `core/api/fanta.api.ts` e modelli in `core/models/fanta.model.ts`. Tutti i testi in italiano; errori del server mostrati in modo leggibile (riusa `notification.service.ts`).
6. Accessibilità: label associate, focus visibile, contrasto, aree tappabili ≥ 44 px, niente contenuto solo a colori.

## Test
Spec per guard e servizi API; test del componente Rosa (contatori, disabilitazioni, invio). Verifica a mano a 360 px e 768 px e riportalo nel report.

## Criteri di accettazione
Registrazione (≥ 14 e < 14), attivazione su account esistente e scelta rosa funzionano end‑to‑end contro il backend; nessuna regressione nelle altre aree; build e test verdi.

## Commit
`feat(fanta): interfaccia mobile per registrazione, attivazione e scelta rosa`
