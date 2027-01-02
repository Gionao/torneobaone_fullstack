# Prompt B12 — Prova generale con dati finti, carico e messa online

Leggi `AGENTS.md`, `DEPLOY.md` e `docs/FANTA_SPEC.md`. Presupposto: tutti i prompt precedenti completati.

## Obiettivo
Dimostrare che il sistema regge una serata reale (fino a ~200 utenti connessi, 8–10 partite) e rendere la messa online ripetibile.

## Cosa fare
1. **Seed di demo** `backend/src/scripts/fanta-demo-seed.ts` (`npm run fanta:demo`, voce da aggiungere in `backend/package.json`): rifiuta di girare se `NODE_ENV=production` o senza `--conferma`; crea su un DB **di prova** 20 squadre reali con 12 giocatori (2 portieri), calendario di 3 serate con 8–10 partite, 100 fantallenatori con rose e formazioni valide, e uno script di "simulazione serata" che inserisce in sequenza eventi e voti casuali (anche ritardati) per provare sostituzioni e ricalcoli. Tutti i dati inequivocabilmente finti (`@demo.invalid`).
2. **Test di carico** `backend/scripts/load-test-fanta.mjs` (solo Node, nessuna dipendenza nuova): 150 client SSE con ticket, 50 utenti che leggono classifica/live ogni 5 s, 3 telecronisti che scrivono eventi/voti a raffica. Misura: latenza dalla scrittura all'evento SSE (p50/p95), errori, uso di memoria del container `api` (limite 512 MB in `docker-compose.yml`), CPU. Soglie: p95 < 2 s, 0 errori 5xx, memoria < 400 MB. Se non rispettate, ottimizza (indici, cache, coalescenza) e ripeti; riporta i numeri prima/dopo.
3. **Test end‑to‑end** dell'intero flusso con supertest (un solo test lungo, leggibile): registrazione → verifica email → rosa → formazione → blocco → telecronista inserisce eventi e voti → punti e classifica → correzione di un voto → ricalcolo → sostituzione automatica.
4. **Configurazione di produzione**: aggiungi a `.env.example` (radice) tutte le nuove variabili con commenti (`FANTA_*`, `GLOBAL_RATE_LIMIT_PER_MIN`, `SSE_MAX_CONNECTIONS`, `ORGANIZZATORE_NOME`); verifica che `docker-compose.yml` le passi all'`api` (oggi usa `env_file: .env`); applica A7 a `Caddyfile` e valida; controlla che il backup notturno comprenda le nuove tabelle (è un `pg_dump` dell'intero DB) e descrivi come ripristinarle.
5. **Piano di rollback** `backend/db/rollback/fanta_rollback.sql` (manuale, **non** eseguito dal runner): elimina in ordine le tabelle `fanta_*`, i ruoli `fantallenatore`, le colonne/trigger aggiunti dalle migrazioni del fanta, con avvertenze in testa. Testalo su una copia del DB.
6. Aggiorna `DEPLOY.md` con una sezione "Fantacalcio" (comandi di migrazione, variabili, controllo SSE con `curl -N`, come cambiare le date dal `.env` e riavviare `docker compose up -d api`).
7. **Checklist pre‑torneo** in `docs/CHECKLIST_SERATA.md`: prima della serata (backup, date, limiti di traffico, account telecronisti provati, prova da 2 telefoni diversi), durante (chi controlla cosa, come ricalcolare), dopo (chiusura serata, verifica classifica).

## Criteri di accettazione
Soglie di carico rispettate e documentate; e2e verde; rollback provato; `DEPLOY.md` e checklist aggiornati; CI (typecheck, build, test) verde.

## Commit
`feat(fanta): prova generale, test di carico, rollback e documentazione di deploy`
