# Prompt per Codex — autenticazione Torneo Baone

Usa questi prompt nella repository `torneobaone_fullstack`, uno alla volta e nello stesso thread Codex. Non chiedere a Codex di creare una nuova fase o un nuovo progetto: ogni prompt è un incremento piccolo della stessa implementazione.

## Contesto comune da includere implicitamente

Il progetto è un monorepo Angular standalone + Node.js/Express + TypeScript + PostgreSQL 18.7. Il backend usa `pg`, SQL nei repository e `withTransaction` in `backend/src/db/pool.ts`. L’autenticazione usa bcrypt, access JWT HS256 in memoria, refresh JWT/token opaco ruotato in cookie HttpOnly `tb_refresh`, hash del refresh token in database e revoca della famiglia in caso di riuso.

Il modello applicativo è:

- una sola identità canonica in `utenti`;
- ruoli multipli e permessi derivati dai ruoli;
- profilo sportivo separato per il giocatore;
- il capitano è anche giocatore;
- il capitano può operare solo sulle proprie squadre;
- il giocatore normale non riceve ruoli gestionali;
- staff e amministratori possono avere più ruoli;
- il Super Admin non può essere disabilitato o rimosso se è l’ultimo attivo;
- niente 2FA in questa implementazione;
- nessuna migrazione automatica dei dati PHP: verrà gestita separatamente;
- non aggiungere il Fanta Calcio ora;
- non creare pagine non richieste oltre ai flussi auth necessari.

Regole operative per ogni prompt: prima ispeziona il codice e i test coinvolti; modifica solo ciò che serve; riusa convenzioni e componenti esistenti; non introdurre ORM o dipendenze nuove; usa query parametrizzate; aggiungi o aggiorna test; esegui i test pertinenti; alla fine riassumi file modificati, comandi eseguiti e problemi rimasti. Non fare commit, push, migrazione dati o modifiche distruttive.

---

## Prompt 1 — audit e piano tecnico minimo

Analizza l’implementazione auth attuale senza modificarla. Controlla in particolare:

- `backend/src/modules/auth/**`;
- `backend/src/config/roles.ts` e `capabilities.ts`;
- migrazioni `0002`, `0009`, `0010` e seed;
- `backend/src/modules/admin`, `capitano`, `pos`, `archivio`;
- `frontend/src/app/core/auth/**`;
- interceptor, routing, guard e pagine auth già presenti;
- test backend e configurazione Angular.

Produci un breve report nel terminale con: cosa funziona, cosa è stub, incoerenze tra schema e TypeScript, endpoint realmente esposti, rischi di sicurezza e lista esatta dei file che dovranno cambiare. Non implementare ancora nulla.

## Prompt 2 — correggi il modello PostgreSQL unificato

Partendo dall’audit, completa o correggi solo le migrazioni e i seed PostgreSQL necessari per il modello utenti unificato. Mantieni compatibilità con le tabelle torneo già esistenti e con `auth_refresh_tokens`.

Verifica almeno:

- identità unica in `utenti`;
- ruoli multipli senza la vecchia limitazione `admin/capitano/giocatore` se impedisce i ruoli futuri;
- profilo giocatore separato;
- relazione capitano-squadra con un solo capitano attivo per contesto;
- permessi/capability derivati dai ruoli;
- `token_version`;
- refresh token con hash, rotazione, famiglia e revoca;
- indici, foreign key e transazioni;
- compatibilità con PostgreSQL 18.7.

Non implementare la migrazione dei dati PHP. Aggiungi test o verifiche SQL per i vincoli non banali e aggiorna il README delle migrazioni se necessario.

## Prompt 3 — rendi coerente il principal backend

Implementa il caricamento dell’identità canonica in `utenti` come fonte autorevole per login e autorizzazione. Il principal deve esporre in modo coerente `userId`, tipo account, ruoli, capability, aree disponibili, stato account, verifica email e cambio password obbligatorio.

Elimina le ambiguità tra ID legacy (`admin.id`, `capitani.id`, `giocatori.id`) e ID canonico. Mantieni compatibilità solo dove serve ai moduli ancora esistenti. Un account disabilitato, non abilitato al login o con token version non valido deve ricevere 401.

Aggiorna i test unitari del principal e i test di integrazione auth senza cambiare il contratto pubblico inutilmente.

## Prompt 4 — completa e rinforza l’auth Express

Rivedi `auth.routes.ts`, controller, service, repository e middleware. Completa i flussi già previsti:

- login con username o email;
- refresh con cookie HttpOnly e rotazione;
- rilevamento riuso e revoca della famiglia;
- logout;
- `/me`;
- cambio password con incremento di `token_version` e revoca sessioni;
- registrazione capitano;
- verifica e reinvio verifica email;
- recupero e reset password.

Non aggiungere 2FA. Mantieni risposte che non rivelino se un’email esiste nei flussi sensibili. Verifica cookie `Secure`, `SameSite`, `HttpOnly`, CORS/credentials, rate limit, validazione input e gestione errori. Usa `withTransaction` per le operazioni multi-tabella.

Completa i test di integrazione per successi, errori, riuso refresh, account disabilitato, token obsoleto e password reset.

## Prompt 5 — ruoli, capability e regole di dominio

Rendi effettive le regole autorizzative nel backend:

- un capitano può leggere e modificare solo la propria squadra e i propri giocatori autorizzati;
- un giocatore non può accedere ad aree gestionali;
- staff e amministratori possono avere ruoli multipli;
- le capability sono calcolate dai ruoli attivi;
- il Super Admin bypassa le capability ma resta soggetto ai vincoli di sicurezza;
- assegnazione e revoca ruoli devono controllare gerarchia e ambito;
- non è possibile lasciare il sistema senza Super Admin attivo.

Controlla tutti i router privati in admin, capitano, POS e archivio. Ogni route deve avere middleware server-side, indipendentemente dai guard Angular. Aggiorna `area-access`, middleware e test della matrice autorizzativa.

    ## Prompt 6 — completa AuthService e SessionStore Angular

    Implementa il frontend senza usare localStorage o sessionStorage per access token o refresh token.

    Completa:

    - `AuthService` con signal/token in memoria;
    - login, refresh, logout, `/me`, cambio password, registrazione, verifica, recupero e reset;
    - ripristino sessione all’avvio tramite refresh cookie;
    - stato loading/initializing/error senza race condition;
    - deduplicazione delle richieste refresh simultanee;
    - aggiornamento e cancellazione di `SessionStore`;
    - tipi coerenti con il principal backend.

    Mantieni gli endpoint e il contratto esistenti salvo evidenza contraria nel codice. Aggiungi test Angular per login, refresh, logout, errore refresh e sessione iniziale.

## Prompt 7 — interceptor HTTP robusti

Completa gli interceptor Angular esistenti. L’access token va aggiunto come Bearer solo alle richieste appropriate. Le richieste auth non devono entrare in loop.

Su un solo 401 per richiesta, prova il refresh usando il cookie HttpOnly e poi ritenta la richiesta originale una sola volta. Se il refresh fallisce, cancella la sessione locale e reindirizza al login. Gestisci richieste concorrenti con un solo refresh in corso.

Gestisci anche 403 distinguendo accesso negato da `password_change_required`, usando le route già presenti. Non duplicare la logica tra `auth-token.interceptor.ts` e `unauthorized.interceptor.ts`. Aggiungi test con `HttpTestingController`.

## Prompt 8 — guard e autorizzazione di navigazione

Implementa davvero `authGuard`, `guestGuard`, `areaGuard`, `capabilityGuard`, `captainVerifiedGuard` e `passwordChangeGuard` usando `SessionStore`/servizi esistenti.

Requisiti:

- route pubbliche accessibili senza sessione;
- route private verso login con `returnUrl`;
- area non disponibile verso `/403`;
- capability mancante verso `/403`;
- capitano non verificato verso il flusso di verifica;
- cambio password obbligatorio verso la pagina apposita;
- nessun guard deve sostituire i controlli server-side.

Controlla `app.routes.ts` e tutte le route area admin, capitano, giocatore, POS e archivio. Aggiungi test dei guard e non modificare le pagine pubbliche esistenti.

## Prompt 9 — pagine auth minime e integrazione UI

Completa solo le pagine auth necessarie già previste dal progetto: login, registrazione capitano, verifica email, reinvio verifica, password dimenticata, reset password, cambio password, profilo/sessione e forbidden.

Usa componenti standalone, Signals e componenti UI già presenti. Collega i form ai servizi reali, mostra errori coerenti, disabilita il submit durante le richieste, gestisci stati di successo e fallimento e rispetta accessibilità da tastiera e messaggi non rivelatori.

Non ricreare le pagine pubbliche già esistenti: calendario, classifica, foto, home, live, not-found, partita-dettaglio, squadra-dettaglio e squadre. Non implementare ancora pagine gestionali mancanti salvo quelle indispensabili al cambio password e al profilo.

## Prompt 10 — integrazione delle aree già presenti

Collega l’auth reale alle route e ai layout già presenti di admin, capitano, giocatore, POS e archivio. Correggi solo i problemi necessari per:

- visualizzare area e ruolo corrente;
- cambiare area quando l’utente ne possiede più di una;
- nascondere azioni senza capability;
- impedire accessi diretti non autorizzati;
- rispettare `mustChangePassword`;
- mostrare logout e stato sessione nel layout.

Non inventare pagine di dominio nuove. Mantieni il comportamento pubblico invariato e aggiorna i test di routing/UI che risultano rotti.

## Prompt 11 — verifica finale senza migrazione dati

Esegui una verifica completa dell’implementazione auth senza toccare dati reali:

- lint e typecheck backend/frontend;
- test unitari e integrazione backend;
- test Angular;
- build production;
- controllo delle migrazioni su database PostgreSQL di test;
- ricerca di TODO/stub auth residui;
- ricerca di token in localStorage/sessionStorage o log;
- verifica che ogni route privata abbia protezione server-side;
- verifica che le route pubbliche continuino a funzionare.

Correggi solo problemi introdotti o direttamente pertinenti all’auth. Produci un report finale con comandi eseguiti, risultati, file modificati, rischi residui e ciò che resta volutamente escluso: migrazione dati PHP, 2FA e Fanta Calcio.
