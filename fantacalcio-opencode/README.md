# Fantacalcio del Torneo Baone — pacchetto prompt per opencode

Questo pacchetto contiene tutto quello che serve per far costruire a **opencode** il fantacalcio dentro il tuo sito esistente (`Gionao/torneobaone_fullstack`: Angular 19 + Express + PostgreSQL), **e** per correggere i problemi trovati leggendo il codice.

## Cosa contiene
```
AGENTS.md                    → da copiare nella radice del repo (opencode lo legge da solo)
docs/FANTA_SPEC.md           → regole di gioco complete (da copiare in docs/ del repo)
prompts/00-baseline.md       → stato di partenza e branch
prompts/A-correzioni/        → 7 prompt che correggono i problemi trovati (da fare PRIMA)
prompts/B-fantacalcio/       → 12 prompt che costruiscono il fantacalcio
guida/GUIDA_MESSA_ONLINE.md  → variabili .env, deploy sul tuo VPS, prova generale
```

## Come si usa (una volta sola per progetto)
1. Clona il repo in locale, crea il branch: `git checkout develop && git pull && git checkout -b feature/fanta`.
2. Copia `AGENTS.md` nella radice del repo e `docs/FANTA_SPEC.md` in `docs/` (crea la cartella se manca). Committa: `git add -A && git commit -m "docs: istruzioni agente e specifica fanta"`.
3. Avvia opencode nella radice del repo (`opencode`).
4. Per ogni prompt, **in ordine**: apri il file, incolla tutto il contenuto in opencode, aspetta la fine, **leggi il report finale**, controlla che typecheck/build/test siano verdi, poi passa al successivo. Se qualcosa non torna, chiedi a opencode di correggere prima di proseguire.
5. Consigliato: una sessione nuova (o `/compact`) ogni 2-3 prompt, per tenere il contesto pulito.

## Ordine di esecuzione
| # | File | Cosa fa |
|---|---|---|
| 0 | `00-baseline` | Branch, stato dei test, mappa di ciò che c'è |
| 1 | `A1-permessi-telecronista` | Il telecronista può inserire eventi, risultato e voti (oggi no) |
| 2 | `A2-limite-rosa-12` | Limite giocatori per squadra: 12 (oggi 10 nel DB e 9+capitano nel form) |
| 3 | `A3-portiere-capitano` | Un capitano portiere non perde la qualifica |
| 4 | `A4-integrita-eventi` | Eventi sempre legati a un giocatore, coerenza squadra/partita |
| 5 | `A5-account-giocatori` | I giocatori possono attivare l'account e fare login (oggi è impossibile) |
| 6 | `A6-ruoli-multipli-area-fanta` | Più ruoli sullo stesso account, nuovo ruolo e area `fanta` |
| 7 | `A7-sse-infrastruttura` | Aggiornamenti live (SSE) con ticket sicuro e Caddy |
| 8 | `B01` … `B12` | Il fantacalcio: DB, registrazione, admin, rosa, formazioni, motore punteggi, console voti, classifiche, UI mobile, privacy, prova generale |

## Problemi trovati → dove si risolvono
| Problema nel codice attuale | Prompt |
|---|---|
| Il telecronista ha solo `partite.limited`: `POST /admin/partite/:id/eventi` e `PUT .../risultato` richiedono `partite.manage` | A1 |
| Trigger `guard_max_dieci_giocatori` (10), `zod max(9)` e form `max="9"` impediscono squadre da 12 | A2 |
| Il capitano ha `ruolo = 'Capitano'` e non può essere segnato portiere | A3 |
| `eventi_partita.id_giocatore` è opzionale (`nome_libero`): quegli eventi non fanno punti | A4 |
| Giocatori senza password/login; inoltre `auth_refresh_tokens.subject_kind` ammette solo `staff`,`capitano` | A5 |
| `utenti_ruoli` ammette 3 ruoli; una sessione ha un solo `kind` e le aree dipendono da quello | A6 |
| La pagina live usa polling; `requireAuth` accetta il token anche in query string; Caddy con `encode` può bufferizzare lo streaming | A7 |
| Consenso minori: le tabelle esistenti non prevedono un fantallenatore | B02 |

## Decisioni già prese (le trovi applicate nei prompt)
Rosa di 8 (1–2 portieri, max 3 per squadra reale) · 5 titolari + 3 riserve · formazione per serata con blocco al calcio d'inizio · punti: voto + gol 3, MVP 3, ammonizione −0,5, espulsione −2, autogol −2, doppia ammonizione −2,5 · aggiornamento live senza conferma · account con nome, cognome, nickname, squadra, email, password · under 14 con consenso del genitore · date dal `.env` · capitani e giocatori attivano il fanta sullo stesso account · fanta gratuito.

## Assunzioni mie (da verificare)
1. Il capitano **è contato** nel massimo di 12 giocatori; il campo `numero_giocatori_previsto` sale da 9 a 11 mantenendo la semantica attuale.
2. Se non schieri una formazione, vale l'ultima schierata.
3. "Serata" = giorno delle partite, con cutoff alle 05:00.
4. Il flusso minori è un'indicazione operativa, non una consulenza legale: fallo validare dalla parrocchia.
