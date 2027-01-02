# Prompt A6 — Più ruoli sullo stesso account e nuova area `fanta`

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezioni 1 e 10).

## Problema
- `utenti_ruoli.ruolo` ha `CHECK (ruolo IN ('admin','capitano','giocatore'))` (0010).
- Il login (`modules/auth/auth.service.ts`, funzione `login`) sceglie **un solo `kind`** per sessione con precedenza staff > capitano > giocatore; `principal.loader.ts` costruisce il principal per quel kind e `availableAreas` dipende solo dal kind (`capitano` → `['capitano']`, `giocatore` → `['giocatore']`) e, in `area-access.ts`, `canAccessArea` **ricalcola** le aree dal `kind` ignorando `principal.availableAreas`.
- `jwt.service.ts` accetta solo `['staff','capitano','giocatore']`; `auth_refresh_tokens.subject_kind` ammette (dopo A5) `staff, capitano, giocatore`.
Un capitano o un giocatore che vuole giocare al fanta con lo stesso login non avrebbe l'area `/fanta`, e un fantallenatore "puro" non avrebbe un `kind` valido.

## Obiettivo
Introdurre il ruolo `fantallenatore` e l'area `fanta` in modo **additivo**: chi ha il ruolo vede anche `/fanta`, qualunque sia il suo kind di sessione.

## Cosa fare
1. **DB** (nuova migrazione): amplia il CHECK di `utenti_ruoli.ruolo` con `'fantallenatore'`; amplia `auth_refresh_tokens.subject_kind` con `'fantallenatore'`.
2. **Backend tipi e config**: `config/roles.ts` → `Area` include `'fanta'`; `modules/auth/principal.types.ts` → `AccountKind` include `'fantallenatore'` e nuovo `FantaPrincipal` (`kind: 'fantallenatore'`, `email`, `displayName`, `nickname: string | null`); `jwt.service.ts` accetta il nuovo kind.
3. **Loader** (`principal.loader.ts`): nuovo ramo per `kind === 'fantallenatore'` (richiede il ruolo in `utenti_ruoli`). In **tutti** i rami aggiungi `'fanta'` a `availableAreas` se `roles.includes('fantallenatore')`. Non rompere l'ordine attuale delle aree.
4. **area-access.ts**: `availableAreas(p)` deve includere `'fanta'` quando `p.roles` contiene `fantallenatore` (non ricalcolare ignorando il principal). Aggiungi `'fanta.'` nei `PREFIX_AREA` solo se utile; le capability fanta **non** vengono assegnate allo staff.
5. **Login**: precedenza `staff > capitano > giocatore > fantallenatore`. Un account solo-fanta fa login come `fantallenatore`. Aggiorna `refresh` e `issue` di conseguenza.
6. **Middleware**: `requireArea('fanta')` già utilizzabile; crea `requireFantaAccount` (in `modules/fanta/middleware/`) che carica l'account fanta dell'utente (tabella creata in B01: per ora lascia l'implementazione con interfaccia e stub documentato) e verifica email verificata.
7. **Frontend**: `core/auth/models/area.model.ts` (`Area` + `'fanta'`), `principal.model.ts` (`AccountKind`, `FantaPrincipal`), `core/config/areas.config.ts` (`AREAS.fanta = { label: 'Fantacalcio', path: '/fanta', description: 'Forma la tua squadra e segui la classifica' }`, aggiungi a `AREA_ORDER`, e adegua `isArea`), `app.routes.ts` (nuova route `fanta` con `authGuard, passwordChangeGuard, areaGuard`, `data: { area: 'fanta' }`, lazy su `features/fanta/fanta.routes.ts` che per ora espone una pagina segnaposto "Fantacalcio: in arrivo"), `layouts/private-shell` (gestire `shell = 'fanta'`: voci di navigazione per ora Home), `area-switcher`, `selettore-area`, `profilo`, `area-redirect.service.ts` (redirect post-login: se l'unica area è `fanta` vai a `/fanta`; se più aree mostra il selettore come oggi).
8. **Test**: aggiorna `tests/unit/principal-loader.test.ts`, `capabilities.test.ts` e gli spec frontend (`session.store.spec.ts`, `auth-guards.spec.ts`, `private-layout.spec.ts`); nuovi test: capitano con ruolo fanta vede `['capitano','fanta']`; account solo-fanta fa login come `fantallenatore`; utente senza il ruolo riceve 403 su `/fanta`; refresh token per il nuovo kind funziona.

## Vincoli
Nessun cambiamento ai permessi esistenti. Nessun ruolo fanta assegnato automaticamente a nessuno (lo farà il flusso B02).

## Criteri di accettazione
Login e refresh funzionano per tutti e quattro i kind; le aree mostrate sono quelle attese; build e test verdi in backend e frontend.

## Commit
`fix: ruolo fantallenatore e area fanta su account multi-ruolo`
