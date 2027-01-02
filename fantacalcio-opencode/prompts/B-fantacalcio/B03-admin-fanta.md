# Prompt B03 — Area admin del fanta: scadenze, punteggi, utenti, ricalcolo

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezioni 2, 6, 11). Presupposto: B01, B02 completati.

## Obiettivo
Permettere agli organizzatori di governare il fanta dalla sezione `/admin` esistente.

## Cosa fare
1. **Capability** `fanta.admin` (backend `config/capabilities.ts`, frontend `capability.model.ts`), assegnata a `torneo.amministratore` e `partite.gestore`. Super admin già incluso. Aggiorna `tests/unit/capabilities.test.ts`.
2. **API** `/api/admin/fanta/*` (`requireCapability('fanta.admin')`):
   - `GET/PUT /config`: `scelta_apertura`, `scelta_chiusura` (override; `null` = ripristina il valore di `.env`); restituisce anche il valore effettivo e la sua origine (`db` o `env`). Valida apertura < chiusura. Audit.
   - `GET/PUT /punteggi`: i sei valori (intervallo −20…+20, passo 0,5), audit con prima/dopo; dopo il salvataggio **ricalcolo totale in background** (quando B06 è pronto: per ora chiama un'interfaccia `fantaRecalc.tutto(idTorneo)` con implementazione stub) e risposta immediata con `{ ricalcolo: 'avviato' }`.
   - `GET /utenti?query=&stato=&pagina=`: nickname, nome squadra, stato, email, data registrazione, rosa completa (sì/no). **Mostra i dati personali solo a `fanta.admin`** e mai in log.
   - `POST /utenti/:id/sospendi`, `/riattiva`, `DELETE /utenti/:id` (cancellazione con stessa logica di B02), tutti con audit; la sospensione porta il profilo a `sospeso` e invalida le sessioni (`token_version + 1`).
   - `POST /ricalcolo` (ricalcolo totale, idempotente, un solo ricalcolo alla volta: 409 se già in corso) e `GET /ricalcolo/stato`.
   - `GET /audit?entita=&pagina=` (lettura di `fanta_audit`, utile per controllare le modifiche dei telecronisti).
   - `GET /riepilogo`: numeri utili (iscritti, rose complete, minori in attesa del genitore, serate, ultimo ricalcolo).
3. **Frontend** in `features/admin/fanta/` (lazy, route `/admin/fanta`, `capabilityGuard` con `fanta.admin`, voce nel menu admin): pagine Riepilogo, Scadenze, Punteggi (form con anteprima "esempio: gol con voto 6,5 = 9,5"), Utenti (lista con ricerca e azioni con conferma), Audit. Mobile-first, stati di caricamento/errore/vuoto.
4. **Test**: autorizzazione (chi non ha `fanta.admin` riceve 403), validazioni, audit scritto, un solo ricalcolo alla volta.

## Criteri di accettazione
Un admin può cambiare scadenze e punteggi dalla UI; le modifiche sono tracciate; chi non è autorizzato non vede né chiama nulla; build e test verdi.

## Commit
`feat(fanta): pannello admin (scadenze, punteggi, utenti, ricalcolo, audit)`
