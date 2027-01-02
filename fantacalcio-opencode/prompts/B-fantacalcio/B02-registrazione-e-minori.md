# Prompt B02 — Registrazione del fantallenatore, attivazione su account esistente, minori

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezioni 1 e 10). Presupposto: A5, A6, B01 completati.

## Obiettivo
Far nascere fantallenatori in tre modi: nuovo account, attivazione su un account già esistente (capitano, giocatore, staff), e account di under 14 con conferma del genitore.

## Cosa fare (solo backend; le pagine arrivano in B09)
Tutte le rotte sotto `/api/fanta`. Validazione `zod`, `authLimiter` sulle pubbliche, errori in italiano.

1. `POST /api/fanta/auth/register` (pubblica). Campi: `nome, cognome, nickname, nome_squadra, data_nascita, email, password, accetta_privacy, accetta_regolamento`.
   - nickname: 3–20 caratteri `[A-Za-z0-9_.-]`, univoco case-insensitive; nome squadra: 3–40 caratteri, univoco per edizione; blocca parole volgari con una piccola lista configurabile (`config/fanta-blocklist.ts`).
   - Età calcolata **alla data di oggi** con una funzione pura testata (`eta(dataNascita, oggi)`); data nel futuro o età < 5 anni → 400.
   - Se esiste già un `utenti` con quell'email e login abilitato → 409 con messaggio "Hai già un account: accedi e attiva il fantacalcio dal tuo profilo" (senza rivelare altro).
   - **≥ 14 anni**: crea `utenti` (`accesso_abilitato = TRUE`), `utenti_ruoli = fantallenatore`, `fanta_profili` (stato `attivo`), `fanta_squadre` per l'edizione attiva, registra versione e data di accettazione di privacy e regolamento; invia email di **verifica** (token `email_verifica` con `id_utente`; adatta `auth.controller`/`verify-email` e `resend-verification` in modo che gestiscano i token con `id_utente` senza cambiare il comportamento per capitani e giocatori).
   - **< 14 anni**: crea `utenti` con `accesso_abilitato = FALSE` **senza** ruolo, profilo in stato `in_attesa_genitore`, record in `fanta_genitori_consensi` e invia al genitore email con **link** e **OTP a 6 cifre** (come `autorizzazioni_genitore`: hash di token e OTP, scadenza link 72 h, OTP 15 min, max 5 tentativi, reinvio con intervallo minimo di 60 s). L'email del genitore deve essere **diversa** da quella del minore e non coincidere con un altro account minorenne.
2. `POST /api/fanta/auth/parent/confirm` `{ token, otp }` (pubblica): se valido → `accesso_abilitato = TRUE`, ruolo `fantallenatore`, profilo `attivo`, invia al ragazzo l'email di verifica. `POST /api/fanta/auth/parent/resend` `{ token }` con cooldown. Risposte generiche per non rivelare l'esistenza di account.
3. `POST /api/fanta/account/activate` (autenticata, qualunque kind): attiva il fanta su un account esistente. Richiede `nickname, nome_squadra, accetta_*` e, se manca `utenti.data_nascita`, anche la data di nascita (da salvare). Richiede **email verificata**. Se l'età è < 14 → stesso flusso del genitore (il ruolo viene assegnato solo alla conferma). Idempotente (se già attivo → 409 chiaro).
4. `GET /api/fanta/account/me`: nickname, squadra, stato, email verificata, rosa completa sì/no (per ora `false`), età "minorenne" sì/no. `PATCH /api/fanta/account/me`: cambio nickname e nome squadra **solo prima della chiusura scelta rosa** (stesse regole di unicità).
5. `GET /api/fanta/auth/disponibilita?nickname=&nome_squadra=` (pubblica, rate limit stretto): `{ nickname_libero, squadra_libera }`.
6. **Cancellazione account fanta**: `DELETE /api/fanta/account` (richiede password): cancella profilo, squadra, rosa, formazioni, cache e rimuove il ruolo; se l'utente non ha altri ruoli e nessun profilo collegato elimina/anonimizza `utenti` (valuta `account-deletion-request` esistente in `auth.controller.ts` e non duplicare logica inutilmente). Registra in `audit_iscrizioni`/`fanta_audit` solo l'azione, senza dati personali.
7. Implementa il middleware `requireFantaAccount` (stub di A6): carica profilo e squadra fanta, richiede `stato = 'attivo'` ed email verificata (403 con codice `email_non_verificata` distinguibile), lo espone su `req.fanta`.
8. Le email usano `shared/mailer/mailer.service.ts` con lo stesso stile; per i minori il testo è comprensibile a un genitore e indica titolare del trattamento (la parrocchia: leggi il nome da `tornei`/documenti o da una variabile `ORGANIZZATORE_NOME` nuova, opzionale).

## Sicurezza e privacy
Nessun dato del minore nei log; token e OTP solo come hash a DB; risposte identiche per email inesistente/esistente dove possibile; rate limit su OTP; niente dati personali nelle risposte pubbliche.

## Test
Registrazione ≥ 14, < 14 (account inattivo, nessun login possibile), conferma genitore corretta/errata/scaduta/tentativi esauriti, email genitore uguale al minore rifiutata, attivazione su account capitano, doppia attivazione, nickname duplicato (case-insensitive), cancellazione, e che un capitano non perda nessuna funzione esistente.

## Criteri di accettazione
Tutti i flussi funzionano via API; i minori di 14 anni non possono accedere prima della conferma; build e test verdi.

## Commit
`feat(fanta): registrazione fantallenatori, attivazione su account esistente, consenso genitore`
