# Prompt B01 — Database del fanta, configurazione da `.env`, calcolo delle serate

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezioni 2, 3, 4, 6, 10). Presupposto: A1–A7 completati.

## Obiettivo
Creare le tabelle del fanta, la configurazione (valori da `.env` con override da DB) e la logica pura che calcola le serate.

## Cosa fare
1. **Migrazioni** (numeri progressivi liberi, prefisso `fanta_`, tutte idempotenti e non distruttive). Schema da rispettare, rifinendo tipi e indici dove serve:
   - `fanta_config(id_torneo PK → tornei, scelta_apertura TIMESTAMPTZ NULL, scelta_chiusura TIMESTAMPTZ NULL, updated_at, updated_by)`
   - `fanta_punteggi(id_torneo, codice TEXT, valore NUMERIC(5,2), PK(id_torneo,codice))` con codici: `gol, mvp, ammonizione, espulsione, gol_autorete, doppia_ammonizione`
   - `fanta_profili(id_utente PK → utenti ON DELETE CASCADE, nickname VARCHAR(20), stato TEXT CHECK in ('attivo','in_attesa_genitore','sospeso'), privacy_versione, regolamento_versione, accettati_at, created_at)` + indice unico su `lower(nickname)`
   - `fanta_squadre(id, id_utente → fanta_profili, id_torneo, nome VARCHAR(40), created_at)` con `UNIQUE(id_utente,id_torneo)` e indice unico su `(id_torneo, lower(nome))`
   - `fanta_rosa(id_fanta_squadra, id_giocatore → giocatori, created_at, PK(entrambi))` + trigger `BEFORE INSERT` che impedisce più di **8** righe per fanta squadra (con `pg_advisory_xact_lock`, stile `guard_max_dieci_giocatori`)
   - `fanta_formazioni(id, id_fanta_squadra, data_serata DATE, creata_automaticamente BOOLEAN default false, updated_at, UNIQUE(id_fanta_squadra,data_serata))` e `fanta_formazione_slot(id_formazione, id_giocatore, tipo CHECK in ('titolare','riserva'), ordine SMALLINT, PK(id_formazione,id_giocatore), UNIQUE(id_formazione,tipo,ordine))`
   - `fanta_voti(id, id_partita → partite ON DELETE CASCADE, id_giocatore → giocatori, voto NUMERIC(3,1) CHECK (voto BETWEEN 1 AND 10 AND (voto*2) = trunc(voto*2)), id_utente_autore → utenti, created_at, updated_at, UNIQUE(id_partita,id_giocatore))`
   - `fanta_punteggi_cache(id_fanta_squadra, data_serata, punti NUMERIC(6,2), definitivo BOOLEAN, dettaglio JSONB, calcolato_at, PK(id_fanta_squadra,data_serata))`
   - `fanta_genitori_consensi` sul modello di `autorizzazioni_genitore` (0004): `id_utente`, dati e email del genitore, `token_hash CHAR(64) UNIQUE`, `otp_hash`, `link_scade_at`, `otp_scade_at`, `tentativi_otp`, `ultimo_invio_at`, `verificato_at`, `consumato_at`, `invalidato_at`
   - Estendi `token_verifica` con `id_utente INTEGER NULL REFERENCES utenti(id) ON DELETE CASCADE` (serve alla verifica email di chi non è capitano/giocatore) e indice.
   - Nuovi `tipi_documento` (`privacy_fanta`, `regolamento_fanta`) con `ON CONFLICT DO NOTHING`.
   Tutte le tabelle hanno indici sulle colonne usate nei filtri (serata, partita, squadra).
2. **Env** (`backend/src/config/env.ts` con zod, e `.env.example` radice e `backend/.env.example` con commenti in italiano): `FANTA_SCELTA_APERTURA`, `FANTA_SCELTA_CHIUSURA` (stringhe ISO opzionali, stesso trattamento di `ISCRIZIONI_APERTURA`), `FANTA_TZ` (default `Europe/Rome`), `FANTA_SERATA_CUTOFF_HOUR` (default 5), `FANTA_ETA_CONSENSO_DIGITALE` (default 14). Valori non validi → errore chiaro all'avvio.
3. **Modulo** `backend/src/modules/fanta/` con:
   - `fanta.config.ts`: `getFantaConfig(idTorneo)` = DB override > `.env`; `sceltaAperta(now, cfg)`; `getPunteggi(idTorneo)` che restituisce i valori di default della spec se mancano righe (e li inserisce in modo pigro).
   - `domain/serate.ts` (**puro**): `serataDi(dataOra: Date, tz, cutoffHour): string` (YYYY-MM-DD), `raggruppaPartiteInSerate(partite)`, `lockAt(partiteDellaSerata)`, `statoSerata(now, partite)` → `'aperta'|'bloccata'|'conclusa'`. Attenzione a DST e alle partite dopo la mezzanotte.
   - `fanta.repository.ts` con le query base (torneo attivo, serate dal calendario reale).
4. **Test** (`backend/tests/unit`): serate (mezzanotte, cutoff, cambio ora legale, partita senza `data_ora`), priorità della configurazione, valori di punteggio di default. Test di migrazione: applicazione da zero e su DB popolato; i vincoli (8 in rosa, voto a mezzi punti, nickname univoco case-insensitive) rifiutano i dati errati.

## Vincoli
Nessuna modifica alle tabelle esistenti a parte `token_verifica`. Le date di `.env` non sono segreti ma non vanno loggate con dati utente.

## Criteri di accettazione
Migrazioni applicabili; `getFantaConfig` rispetta la priorità; funzioni delle serate coperte da test; build e test verdi.

## Commit
`feat(fanta): schema database, configurazione da .env e calcolo serate`
