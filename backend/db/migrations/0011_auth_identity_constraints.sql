-- Rafforza il modello utenti unificato senza cambiare gli ID dei profili torneo.
-- Le migrazioni sono applicate in transazione da src/scripts/migrate.ts.

-- Le assegnazioni di ruolo sono estensibili: il codice applicativo decide quali
-- ruoli conosce e deriva da essi le capability. Non memorizziamo capability utente.
ALTER TABLE utenti_ruoli DROP CONSTRAINT IF EXISTS utenti_ruoli_ruolo_check;
ALTER TABLE utenti_ruoli ALTER COLUMN ruolo TYPE TEXT;
CREATE INDEX IF NOT EXISTS idx_utenti_ruoli_utente_ruolo
  ON utenti_ruoli (id_utente, ruolo);

-- I giocatori restano profili sportivi distinti dall'identità canonica. Il vincolo
-- univoco esistente è sulla PK utenti.id; l'indice facilita i join e i controlli FK.
CREATE INDEX IF NOT EXISTS idx_giocatori_utente ON giocatori (id_utente);

-- La precedente UNIQUE(id_capitano) impediva allo stesso capitano di avere una
-- squadra in tornei diversi. Un capitano attivo può essere assegnato una sola volta
-- nello stesso torneo; NULL rappresenta un unico contesto non ancora assegnato.
ALTER TABLE squadre DROP CONSTRAINT IF EXISTS uq_squadre_id_capitano;
CREATE UNIQUE INDEX IF NOT EXISTS uq_squadre_capitano_torneo_attivo
  ON squadre (id_capitano, COALESCE(id_torneo, 0))
  WHERE id_capitano IS NOT NULL AND attiva;

-- token_version è monotona e non può assumere valori negativi.
ALTER TABLE utenti DROP CONSTRAINT IF EXISTS chk_utenti_token_version;
ALTER TABLE utenti ADD CONSTRAINT chk_utenti_token_version CHECK (token_version >= 0);

-- I refresh token puntano sempre all'identità canonica, mai all'ID del profilo.
-- Il vincolo è validato anche sulle righe già presenti, poi la FK protegge i nuovi
-- inserimenti e cancella i token quando l'identità viene rimossa.
ALTER TABLE auth_refresh_tokens
  DROP CONSTRAINT IF EXISTS fk_auth_refresh_tokens_utente;
ALTER TABLE auth_refresh_tokens
  ADD CONSTRAINT fk_auth_refresh_tokens_utente
  FOREIGN KEY (subject_id) REFERENCES utenti (id) ON DELETE CASCADE NOT VALID;
ALTER TABLE auth_refresh_tokens VALIDATE CONSTRAINT fk_auth_refresh_tokens_utente;

CREATE INDEX IF NOT EXISTS idx_refresh_subject_active
  ON auth_refresh_tokens (subject_kind, subject_id, expires_at)
  WHERE revoked_at IS NULL;
