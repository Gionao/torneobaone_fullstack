# Prompt B11 — Privacy, informative e pagina pubblica del fanta

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezione 10). Presupposto: B02, B08, B10 completati.

> Attenzione: **non scrivere testi legali definitivi**. Produci bozze chiare, segnalate come "DA VALIDARE" dalla parrocchia (titolare del trattamento) prima della pubblicazione.

## Cosa fare
1. **Documenti**: usando tabelle `documenti`/`tipi_documento` esistenti (codici `privacy_fanta`, `regolamento_fanta` creati in B01) inserisci, tramite seed o migrazione con `ON CONFLICT DO NOTHING`, una **versione 1 in bozza** con testo in italiano semplice: titolare, finalità (gestire il gioco), dati trattati (solo quelli elencati in spec), base giuridica (consenso), minori (under 14 con consenso del genitore, 14–17 consenso autonomo), tempi di conservazione (proposta: cancellazione/anonimizzazione entro 6 mesi dalla fine del torneo, da confermare), diritti e contatti, assenza di profilazione e di condivisione con terzi. Mostra le versioni accettate in `fanta_profili`. Aggiungi la pagina pubblica `/fanta/informativa` e collega le accettazioni dei form.
2. **Pagina pubblica `/fantacalcio`** (non `/fanta`, che è l'area privata) nel layout pubblico: cos'è, come si gioca in 4 passi, scadenze lette da un endpoint pubblico `GET /api/public/fanta/info` (date effettive e stato: non aperto/aperto/chiuso), pulsanti "Registrati" e "Accedi", **Top 10 della classifica pubblica** (solo nickname, squadra, punti), link alle regole. Voce nel menu e nel footer del sito (`layouts/parts/site-nav`, `site-footer`); SEO con `seo.service.ts`.
3. **Retention e cancellazione**: script `npm run fanta:anonimizza` (file in `backend/src/scripts/`, voce aggiunta in `backend/package.json`) che, a torneo concluso, anonimizza i dati dei fantallenatori (email, nome, cognome, nickname → segnaposto) mantenendo i punteggi aggregati; da lanciare a mano con `--dry-run` di default. Documenta in `guida/GUIDA_MESSA_ONLINE.md`.
4. **Verifiche di privacy** (test automatici): nessuna risposta pubblica contiene email, nomi reali o id utente; le liste dei giocatori selezionabili mostrano solo nome + iniziale del cognome; i log non contengono email né OTP (`grep` sui logger nuovi); `GET /api/fanta/squadre/:id` non rivela dati personali.
5. Aggiungi nel report un **elenco di controllo per la parrocchia** (10 righe): cosa far validare, chi è il titolare, informativa, registro dei trattamenti, gestione richieste di cancellazione.

## Criteri di accettazione
Informative accessibili e collegate ai form; pagina pubblica funzionante con classifica anonimizzata; script di anonimizzazione con dry‑run; test di privacy verdi; build verde.

## Commit
`feat(fanta): informative, pagina pubblica e anonimizzazione a fine torneo`
