# Prompt A7 — Infrastruttura per gli aggiornamenti live (SSE) e limiti di traffico

Leggi `AGENTS.md` e `docs/FANTA_SPEC.md` (sezione 9).

## Problema
- La pagina live esistente (`GET /api/public/live`, `features/public/pages/live`) si aggiorna solo a richiesta/polling. Per il fanta serve un flusso dal server (**SSE**).
- `EventSource` del browser **non può inviare l'header `Authorization`**. `requireAuth` accetta il JWT anche in `?token=` (pensato per download): usarlo per uno stream metterebbe il token nei log di Caddy e nella cronologia. Serve un **ticket monouso a vita breve**.
- `backend/src/common/middleware/rate-limit.ts`: `globalLimiter` = 300 richieste/minuto **per IP**. Durante la serata decine di utenti dietro la stessa rete (Wi‑Fi dell'oratorio, NAT mobile) condividono l'IP e si bloccano a vicenda.
- `Caddyfile`: `encode zstd gzip` e `reverse_proxy` di default possono bufferizzare/comprimere `text/event-stream` ritardando gli eventi.
- `app.set('trust proxy', 1)` è corretto solo se davanti c'è esattamente un proxy (Caddy): verificalo.

## Obiettivo
Un canale SSE autenticato in sicurezza, robusto a riconnessioni e a 100–200 utenti, più limiti di traffico adeguati a una serata di torneo.

## Cosa fare
1. **Hub SSE** in `backend/src/shared/sse/`:
   - `hub.ts`: registro in memoria di connessioni per `userId`; `subscribe`, `unsubscribe`, `publishToUsers(userIds, evento)`, `publishAll(evento)`; heartbeat con commento `: ping` ogni 20 s; `retry: 5000`; limite **3 connessioni per utente** (la più vecchia viene chiusa) e limite globale configurabile (`SSE_MAX_CONNECTIONS`, default 600); chiusura pulita di tutte le connessioni su `SIGTERM/SIGINT` (il `server.ts` ha già la gestione: integrati lì).
   - `tickets.ts`: ticket casuale (`crypto.randomBytes(32)`), **monouso**, valido 30 s, legato a `userId` e `kind`, in memoria con pulizia periodica. Documenta che richiede **una sola istanza dell'API** (è il caso del `docker-compose.yml`); se in futuro si scala serve Redis/DB.
   - Formato eventi: `event: <tipo>\ndata: <json>\nid: <n>\n\n`.
2. **Router** minimo `backend/src/modules/fanta/stream/stream.routes.ts`, montato in `routes.ts` come `/api/fanta/stream` (prima di tutte le altre rotte fanta):
   - `POST /api/fanta/stream/ticket` → `requireAuth, requireArea('fanta')` → `{ ticket, expiresIn: 30 }`;
   - `GET /api/fanta/stream?ticket=...` → valida e consuma il ticket (401 se mancante/scaduto/già usato), imposta `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, `X-Accel-Buffering: no`, fa `res.flushHeaders()`, registra la connessione nell'hub e la rimuove su `close`. Invia subito un evento `ready`.
   - **Non** usare mai il JWT in query per questo endpoint. Non modificare `requireAuth`; aggiungi in `docs/BASELINE.md` una nota sul rischio del token in query string e su dove viene usato oggi (`grep -rn "query.token\|?token=" backend/src frontend/src`).
3. **Rate limit**: in `env.ts` aggiungi `GLOBAL_RATE_LIMIT_PER_MIN` (default 300, coerente con oggi) e usalo in `globalLimiter`. Crea `fantaLimiter` in `rate-limit.ts` con **chiave = `req.principal.userId`** (fallback IP), 240 richieste/min, da applicare alle rotte `/api/fanta` autenticate; escludi dal conteggio lo stream. Aggiungi le due variabili a `.env.example` con commento ("per la serata del torneo metti 1500").
4. **Caddy** (`Caddyfile`): escludi lo stream dalla compressione (usa un matcher `@compress not path /api/fanta/stream` e `encode @compress zstd gzip`) e per quel percorso usa `reverse_proxy api:8080 { flush_interval -1 }` in un `handle /api/fanta/stream` posto **prima** di `handle /api/*`. Valida con il comando `caddy validate` già in `comandi.txt` (adattato). Non cambiare altro.
5. **Frontend** `core/services/sse.service.ts`: `connect(): Observable<FantaEvent>`, ottiene il ticket con `POST`, apre `EventSource('/api/fanta/stream?ticket=...')`, su errore chiude e **riprova con backoff** (1 s, 2 s, 5 s, 10 s max) chiedendo un nuovo ticket; se fallisce 3 volte passa a **polling** (emette un evento sintetico `poll` ogni 15 s); chiude lo stream quando la scheda è nascosta per più di 60 s e lo riapre al ritorno (`visibilitychange`); esegue dentro la zona Angular. Aggiorna `proxy.conf.json` per il dev se necessario (no buffering).
6. **Test**: ticket monouso/scaduto/di altro utente; limite connessioni per utente; heartbeat e chiusura su `SIGTERM` (test con server HTTP reale e `fetch` in streaming); `fantaLimiter` per utente; spec frontend del servizio con `EventSource` simulato.

## Criteri di accettazione
Un client autenticato ottiene un ticket, apre lo stream e riceve `ready` e gli eventi pubblicati dall'hub; nessun JWT compare negli URL dello stream; 100 connessioni simultanee di prova non degradano l'API; `caddy validate` passa; build e test verdi.

## Commit
`feat: infrastruttura SSE con ticket monouso, limiti per utente e config Caddy`
