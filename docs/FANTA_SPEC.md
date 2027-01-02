# Specifica del Fantacalcio — Torneo Baone

Fonte unica delle regole. Se il codice e questo file divergono, si aggiorna prima questo file (e si segnala).

## 1. Attori
| Attore | Come si identifica | Cosa fa nel fanta |
|---|---|---|
| Fantallenatore | utente con ruolo `fantallenatore` in `utenti_ruoli` | sceglie la rosa, schiera la formazione, guarda classifiche e live |
| Capitano / Giocatore del torneo | utenti con ruolo `capitano` / `giocatore` | possono **attivare il fanta sul proprio account** (stesso login) |
| Telecronista | staff, settore `partite`, ruolo `telecronista` | inserisce eventi, risultato e **voti** durante e dopo le partite |
| Gestore partite / Admin | staff | corregge tutto; configura punteggi e scadenze |

Un account può avere più ruoli. Il login è unico (email o username) e dopo l'accesso si sceglie l'area (`/capitano`, `/giocatore`, `/admin`, **`/fanta`**...).

## 2. Date e configurazione (`.env`)
Le date le imposta l'organizzatore nel file `.env` del server:
```
FANTA_SCELTA_APERTURA=2027-05-01T09:00:00+02:00   # apre la scelta della rosa
FANTA_SCELTA_CHIUSURA=2027-05-20T21:00:00+02:00   # chiude la scelta della rosa (prima della prima partita)
FANTA_TZ=Europe/Rome
FANTA_SERATA_CUTOFF_HOUR=5                         # partite prima delle 05:00 appartengono alla serata del giorno prima
FANTA_ETA_CONSENSO_DIGITALE=14
```
All'avvio (e a ogni lettura della configurazione) vale: **valore impostato da admin nel DB > valore di `.env`**. Se mancano entrambi la scelta rosa è chiusa.

## 3. Rosa
- Esattamente **8 giocatori**, scelti tra quelli **selezionabili**: giocatori di squadre dell'edizione attiva con `squadre.stato_approvazione = 'approvata'` e `squadre.attiva = TRUE`, non ritirati (`ritirato_at IS NULL`), `stato_iscrizione <> 'annullato'`.
- Da **1 a 2 portieri**. Massimo **3 giocatori della stessa squadra reale**.
- Nessun prezzo o budget. Nessun cambio dopo la chiusura della scelta. Fino alla chiusura la rosa si può modificare liberamente.
- Un giocatore è "portiere" se è marcato come tale in modo affidabile (vedi prompt A3: il capitano non deve perdere la qualifica di portiere).
- Un giocatore reale può stare in più rose fanta (nessuna esclusività). Un fantallenatore può scegliere sé stesso e i compagni.

## 4. Serate
- **Serata** = giorno di calendario (fuso `FANTA_TZ`) delle partite, con cutoff: una partita con `data_ora` prima delle 05:00 appartiene alla serata del giorno prima. La serata è calcolata dalle `partite`, non è una tabella da popolare a mano.
- **Blocco formazione**: al `data_ora` della **prima partita della serata**. Dopo il blocco le formazioni di tutti diventano visibili a tutti; prima sono visibili solo al proprietario.
- Una serata è **conclusa** quando tutte le sue partite hanno `giocata = TRUE`.

## 5. Formazione (per serata)
- **5 titolari + 3 riserve ordinate** (priorità 1, 2, 3), tutti dalla rosa di 8.
- Tra i titolari **esattamente 1 portiere**. Le riserve possono essere di qualunque ruolo.
- Modificabile fino al blocco della serata.
- Se il fantallenatore non schiera per una serata: si **copia automaticamente la formazione dell'ultima serata precedente** al momento del blocco. Se non ne esiste nessuna, la squadra fa 0 punti e l'interfaccia lo segnala.

## 6. Punteggio del giocatore in una partita
`punti = voto + somma dei bonus/malus degli eventi` del giocatore in quella partita.
- **Voto**: assegnato dal telecronista, scala 1–10 con mezzi punti (`NUMERIC(3,1)`, multipli di 0,5).
- Un giocatore **ha giocato** se ha un voto in quella partita. Senza voto è "s.v." (senza voto): non fa punti e può essere sostituito.
- Eventi (valori di default, modificabili dall'admin, salvati per edizione in `fanta_punteggi`):

| codice | evento (`eventi_partita.tipo`) | punti |
|---|---|---|
| `gol` | gol | +3 |
| `mvp` | mvp | +3 |
| `ammonizione` | ammonizione | −0,5 |
| `espulsione` | espulsione | −2 |
| `gol_autorete` | autorete | −2 |
| `doppia_ammonizione` | doppia ammonizione (seconda gialla + rosso) | −2,5 |

- `doppia_ammonizione` è **un solo evento** che vale −2,5 (−0,5 per la seconda ammonizione e −2 per l'espulsione). L'eventuale prima ammonizione, se registrata come evento separato, conta a parte (−0,5).
- Eventi senza `id_giocatore` (solo `nome_libero`) **non** assegnano punti. Portieri: nessun bonus/malus per i gol subiti.
- Se un giocatore gioca più partite nella stessa serata, i punti si sommano.
- **I punti non sono mai salvati come verità**: si ricalcolano dai dati grezzi (eventi, voti) con i valori di punteggio correnti. Una tabella cache (`fanta_punteggi_cache`) serve solo alla velocità ed è rigenerabile.

## 7. Sostituzioni automatiche
Per ogni titolare "s.v. definitivo" entra una riserva, in ordine di priorità:
- un titolare è **s.v. definitivo** se non ha alcun voto nella serata **e** tutte le partite della sua squadra reale in quella serata sono `giocata = TRUE` (oppure la sua squadra non gioca quella sera). Prima di allora è "in attesa": 0 punti provvisori, nessuna sostituzione;
- **portiere titolare → solo portiere di riserva**; **giocatore di movimento → solo riserva di movimento**;
- entra la prima riserva compatibile **che ha giocato (ha un voto) e non è già entrata**; se non ce n'è, il titolare vale 0;
- una riserva non può entrare per più di un titolare.
I punti di una serata sono **provvisori** finché la serata non è conclusa, poi **definitivi**. Le correzioni successive (eventi, voti, valori punteggio) ricalcolano comunque tutto.

## 8. Classifiche
- **Generale**: somma dei punti di tutte le serate. **Di serata**: punti della singola serata.
- Parità: vince chi ha la **serata migliore** (punteggio più alto in una singola serata), poi la seconda migliore, poi ordine alfabetico del nickname; le posizioni restano a pari merito se tutto coincide.
- Visibili a tutti gli utenti autenticati del fanta; pubblicamente solo **nickname e nome squadra fanta**.

## 9. Live
Flusso SSE da `/api/fanta/stream` (ticket monouso, vedi prompt A7): quando cambia un evento, un voto, un risultato o un punteggio, gli interessati ricevono l'aggiornamento senza ricaricare. Fallback a polling ogni 15 s se SSE non disponibile.

## 10. Registrazione e minori
- Campi: nome, cognome, **nickname** (univoco, case-insensitive), nome squadra fanta (univoco per edizione, case-insensitive), **data di nascita**, email, password (min 10 caratteri come nel resto del sito), accettazione privacy e regolamento fanta.
- Email con verifica obbligatoria (riusa il meccanismo esistente di verifica email).
- **Under 14** (`FANTA_ETA_CONSENSO_DIGITALE`): l'account resta **inattivo** finché un genitore/tutore non conferma tramite link + codice OTP inviati alla sua email (che deve essere diversa da quella del minore). 14–17: consenso autonomo, con informativa in linguaggio semplice. Il flusso va validato dalla parrocchia (titolare del trattamento) e, se possibile, da un consulente privacy.
- Dati raccolti: solo quelli elencati. Cancellazione account su richiesta (riusa `account-deletion-request`), con cancellazione/anonimizzazione dei dati fanta.
- Nelle liste dei giocatori selezionabili: "Nome + iniziale del cognome" e squadra reale.

## 11. Audit
Ogni inserimento, modifica o cancellazione di **eventi, risultato e voti** da parte dello staff è registrato in `fanta_audit` (chi, quando, prima/dopo). Ogni ricalcolo massivo è registrato.

## 12. Fuori ambito (non fare)
Pagamenti del fanta (è gratuito), prezzi dei giocatori, capitano con bonus, cambi durante il torneo, lega privata tra amici, notifiche push.
