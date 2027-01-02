# Prompt A5 — Account dei giocatori: attivazione, login e gestione

Leggi `AGENTS.md`. Questo prompt è delicato: procedi per passi e fai test a ogni passo.

## Problema (verificato nel codice)
- I giocatori hanno un'identità in `utenti` creata dai trigger (`0010_utenti_unificati.sql`, `sync_giocatore_utente`) con `accesso_abilitato = FALSE` e **nessuna password**. Il flusso di invito (`modules/capitano/giocatori/giocatori.controller.ts` → token `invito_giocatore`; `modules/public/iscrizione/iscrizione.controller.ts` → `submitPlayer`, `verifyEmail`) raccoglie i dati e verifica l'email ma **non fa mai impostare una password**. Quindi oggi i giocatori non possono fare login.
- `backend/db/migrations/0009_auth_tokens.sql` definisce `auth_refresh_tokens.subject_kind CHECK (subject_kind IN ('staff','capitano'))`: anche con l'accesso abilitato, emettere la sessione di un `giocatore` fallirebbe per il vincolo (il JWT e il `loadPrincipal` lo supportano già). Verifica con `SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid='auth_refresh_tokens'::regclass;` (0011 potrebbe averlo cambiato).
- `token_verifica.tipo` ha un CHECK con 4 valori.
- I trigger `sync_*_utente` (0010) riscrivono `utenti` a ogni UPDATE del profilo legacy: **leggi l'intero file**, in particolare `sync_giocatore_utente`, prima di modificare `giocatori.id_utente`.

## Obiettivo
Ogni giocatore può, se vuole, attivare il proprio account (con la stessa email verificata) e accedere all'area giocatore esistente; staff e capitano possono gestire questi account.

## Cosa fare
### 1. Database (migrazione, prossimo numero libero)
- Estendi il CHECK di `auth_refresh_tokens.subject_kind` con `'giocatore'` (drop del vincolo col nome reale, ricrealo con `'staff','capitano','giocatore'`).
- Estendi `token_verifica.tipo` con `'attivazione_account'`.
- Se serve, aggiungi colonna `giocatori.account_attivato_at TIMESTAMPTZ NULL` (solo informativa).

### 2. Backend auth
- Riusa `common/utils/tokens.ts` e `modules/auth/verification-token.service.ts`. Segui lo stesso schema di sicurezza dei reset password (se i token lì sono salvati in chiaro, restano tali per coerenza, ma segnala nel report la possibilità di hash).
- `POST /api/auth/player/request-activation` `{ email }` (pubblico, `authLimiter`): **risposta sempre identica** (niente enumerazione). Se esiste un `giocatore` con quell'email **già verificata** (`email_verificata_at`) e senza account attivo, invia l'email con link `APP_URL/auth/attiva-account?token=...` (scadenza 24 h, invalida i precedenti). Aggiungi la funzione in `shared/mailer/mailer.service.ts`, stile identico alle altre email.
- `POST /api/auth/player/activate` `{ token, password }` (pubblico, `authLimiter`, password con la stessa regola di `auth.schemas.ts`): in **transazione** imposta `utenti.password_hash`, `accesso_abilitato = TRUE`, `email_verificata_at`, marca il token usato, revoca gli altri token. **Regole**:
  - Giocatore **minorenne** (usa la stessa funzione `isMinor` e lo stato calcolato da `refreshPlayerState` del flusso iscrizione): l'attivazione è consentita solo se la sua iscrizione risulta completa e il consenso genitoriale valido; altrimenti risposta 403 con messaggio chiaro ("Il tuo account potrà essere attivato quando il consenso del genitore sarà completato").
  - **Conflitto email**: l'indice `uq_utenti_email_login_ci` impedisce due account con login e stessa email (caso tipico: il capitano è anche giocatore, oppure un giocatore ha già un account fanta). Se esiste già un `utenti` con login abilitato e la stessa email (case-insensitive): se nome e cognome coincidono (case-insensitive) **collega** il profilo `giocatori` a quell'utente (`giocatori.id_utente = esistente`, ruolo `giocatore` in `utenti_ruoli`), senza cambiare la password esistente, e rimuovi l'`utenti` orfano solo se non referenziato da nessuna tabella; se nome/cognome non coincidono rispondi 409 "Questa email è già usata da un altro account: contatta gli organizzatori". Verifica con un test che il trigger `sync_giocatore_utente` **non sovrascriva** nome/email dell'account esistente; se lo fa, gestiscilo (ad esempio eseguendo il collegamento con un UPDATE che non attivi il trigger, o adattando la funzione con una nuova migrazione `CREATE OR REPLACE FUNCTION`).
- `loadPrincipal('giocatore')` deve funzionare per un utente che è anche capitano o staff (nessun cambio, ma aggiungi test).
- Verifica che `forgot-password` / `reset-password` funzionino per un giocatore con login (email su `utenti`), altrimenti correggi.

### 3. Gestione da parte di staff e capitano
- Staff con `torneo.players` (`modules/admin/giocatori`): nuovo stato "Account" (non attivo / attivo / disabilitato) nella lista e nel dettaglio; azioni: **invia link di attivazione**, **disabilita accesso** (`accesso_abilitato = FALSE`, `token_version = token_version + 1` per invalidare le sessioni, revoca refresh token), **riabilita**, **invia reset password**. Tutte con `recordAudit` (prompt A1) e con conferma in UI.
- Capitano (`modules/capitano/giocatori`): può **reinviare l'invito di attivazione** ai soli giocatori della propria squadra (riusa `require-captain-resource`).
- Mai mostrare o loggare password/token.

### 4. Frontend
- Nuova pagina `features/auth/pages/attiva-account` (`/auth/attiva-account`, guest): legge il token, form password + conferma con lo stesso stile delle pagine `reset-password`; esiti: attivato → reindirizza al login con messaggio; token scaduto → richiesta di nuovo link.
- Nuova pagina `features/auth/pages/attiva-account-richiesta` ("Sono un giocatore: crea il mio account") con il solo campo email; link dal login e dal footer dell'area giocatore.
- Lista giocatori admin: colonna "Account" e azioni del punto 3. Dashboard capitano: pulsante per reinvio invito.
- Area giocatore (`features/giocatore`) già esistente: controlla che il login di un giocatore arrivi lì tramite `area-redirect.service.ts`.

### 5. Test
Attivazione riuscita, token scaduto/riusato, enumerazione (risposta identica), minorenne bloccato, conflitto email (con e senza stesso nome), disabilitazione che invalida le sessioni, login giocatore end-to-end con creazione del refresh token (il vincolo `subject_kind` ora lo consente).

## Criteri di accettazione
Un giocatore con email verificata riceve il link, imposta la password, fa login e vede `/giocatore`; staff e capitano gestiscono gli account come descritto; nessuna regressione sul login di staff e capitani; test verdi.

## Commit
`fix: attivazione e gestione account giocatori, refresh token per giocatore`
