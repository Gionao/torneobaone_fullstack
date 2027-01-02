# Prompt A1 — Il telecronista deve poter inserire eventi, risultato e voti

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezioni 1, 6, 11).

## Problema
Il ruolo staff `telecronista` (settore `partite`) ha solo la capability `partite.limited` (`backend/src/config/capabilities.ts`). In `backend/src/modules/admin/partite/partite.routes.ts`:
- `GET /`, `/fasi`, `/:id`, `/:id/eventi` accettano `partite.manage` **o** `partite.limited` (ok, lettura);
- `POST /:id/eventi`, `DELETE /:id/eventi/:eventoId`, `PUT /:id/risultato` richiedono `partite.manage`, quindi il telecronista **non può inserire nulla**, contrariamente a quanto dice il commento in `frontend/src/app/features/admin/admin.routes.ts`.
Inoltre non esiste alcun audit delle modifiche e non esiste il concetto di voto.

## Obiettivo
Dare ai telecronisti esattamente i permessi che servono, senza dare loro il controllo di calendario, creazione/cancellazione partite o altre aree.

## Cosa fare
1. Aggiungi tre capability, specchiate in backend (`config/capabilities.ts`, `ROLE_CAPABILITIES`) e frontend (`core/auth/models/capability.model.ts`):
   - `partite.eventi` → inserire/eliminare eventi di una partita;
   - `partite.risultato` → impostare il risultato (`PUT /:id/risultato`);
   - `partite.voti` → inserire/modificare i voti (usata dal prompt B07).
2. Assegna le tre capability al ruolo `telecronista`. Il ruolo `gestore` e `torneo.amministratore` le ottengono a loro volta (aggiungile alle loro liste, oppure usa `requireCapability('partite.manage', 'partite.eventi')`: scegli l'approccio che lascia `hasCapability` e i test `tests/unit/capabilities.test.ts` più chiari e coerenti).
3. In `partite.routes.ts` cambia i guard: `POST/DELETE eventi` → `partite.manage` **o** `partite.eventi`; `PUT risultato` → `partite.manage` **o** `partite.risultato`. Tutto il resto resta invariato (`partite.delete` solo per chi ce l'ha già).
4. Crea la migrazione `backend/db/migrations/0016_fanta_audit.sql` (o il primo numero libero) con la tabella `fanta_audit` (id BIGINT identity, `entita` TEXT, `id_entita` BIGINT, `azione` TEXT, `prima` JSONB, `dopo` JSONB, `id_utente` INTEGER REFERENCES utenti(id) ON DELETE SET NULL, `created_at` TIMESTAMPTZ default now()) con indice su (`entita`, `id_entita`, `created_at`). La useranno eventi, risultato e voti.
5. Crea un piccolo helper `backend/src/shared/audit/audit.ts` con `recordAudit(entita, idEntita, azione, prima, dopo, idUtente, client?)`. Usalo in `addEvent`, `removeEvent` e `setResult` (salva lo stato prima/dopo; per `removeEvent` leggi la riga prima di cancellarla). Usa `req.principal.userId`.
6. Frontend: aggiorna la route `partite` in `admin.routes.ts` e i componenti `features/admin/partite/eventi` e `.../risultato` in modo che i pulsanti di inserimento appaiano con la capability giusta (usa la direttiva `has-capability` o `AuthorizationService`), e resti nascosto tutto ciò che richiede `partite.manage`/`partite.delete`. Aggiorna il commento di `admin.routes.ts`.
7. Aggiorna `tests/unit/capabilities.test.ts` e aggiungi test: il telecronista **può** `POST eventi` e `PUT risultato`, **non può** creare/modificare/eliminare partite; un utente senza ruolo riceve 403; ogni modifica scrive una riga in `fanta_audit`.

## Vincoli
- Non cambiare i ruoli esistenti né il seed `db/seeds/0001_ruoli_area.sql` (le capability non sono mai salvate a DB).
- Non cambiare il comportamento di chi oggi ha `partite.manage`.

## Criteri di accettazione
- Con un utente staff `partite.telecronista` reale (crealo nei test): 201 su `POST /api/admin/partite/:id/eventi`, 200 su `PUT /:id/risultato`, 403 su `POST /api/admin/partite` e `DELETE /api/admin/partite/:id`.
- `fanta_audit` contiene una riga per ogni operazione con `id_utente` corretto.
- Typecheck, build e test verdi (tranne i test noti).

## Commit
`fix: permessi telecronista su eventi e risultato, audit delle modifiche`
