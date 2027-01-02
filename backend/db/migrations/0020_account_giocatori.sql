-- 0020_account_giocatori.sql
-- Attivazione account giocatori: estende vincoli token/refresh per subject_kind 'giocatore',
-- aggiunge tipo token 'attivazione_account', colonna informativa account_attivato_at,
-- e rende sync_giocatore_utente sicuro quando il profilo viene collegato a un utente gia' attivo.
-- Rollback manuale: ripristinare vincoli/funzione precedenti e DROP COLUMN account_attivato_at.

-- auth_refresh_tokens: include 'giocatore' (idempotente; 0010 l'aveva gia' esteso)
ALTER TABLE auth_refresh_tokens DROP CONSTRAINT IF EXISTS auth_refresh_tokens_subject_kind_check;
ALTER TABLE auth_refresh_tokens ADD CONSTRAINT auth_refresh_tokens_subject_kind_check
  CHECK (subject_kind IN ('staff','capitano','giocatore'));

-- token_verifica: aggiunge 'attivazione_account'
DO $$
DECLARE cname text;
BEGIN
  SELECT conname INTO cname FROM pg_constraint
   WHERE conrelid = 'token_verifica'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%tipo%'
   LIMIT 1;
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE token_verifica DROP CONSTRAINT %I', cname);
  END IF;
END $$;
ALTER TABLE token_verifica ADD CONSTRAINT token_verifica_tipo_check
  CHECK (tipo IN ('email_verifica','reset_password','invito_giocatore','consenso_genitore','attivazione_account'));

ALTER TABLE giocatori ADD COLUMN IF NOT EXISTS account_attivato_at TIMESTAMPTZ NULL;

-- Non sovrascrivere identita'/credenziali di un account gia' abilitato (es. collegamento a utente esistente).
CREATE OR REPLACE FUNCTION sync_giocatore_utente() RETURNS trigger AS $$
DECLARE
  u_accesso BOOLEAN;
BEGIN
  IF NEW.id_utente IS NULL THEN
    INSERT INTO utenti (nome, cognome, email, telefono, data_nascita, indirizzo, accesso_abilitato)
    VALUES (NEW.nome, NEW.cognome, NEW.email, NEW.telefono, NEW.data_nascita, NEW.indirizzo, FALSE)
    RETURNING id INTO NEW.id_utente;
  ELSE
    SELECT accesso_abilitato INTO u_accesso FROM utenti WHERE id = NEW.id_utente;
    IF u_accesso THEN
      UPDATE utenti SET
        telefono = COALESCE(NEW.telefono, telefono),
        data_nascita = COALESCE(NEW.data_nascita, data_nascita),
        indirizzo = COALESCE(NEW.indirizzo, indirizzo)
      WHERE id = NEW.id_utente;
    ELSE
      UPDATE utenti SET nome = NEW.nome, cognome = NEW.cognome, email = NEW.email,
        telefono = NEW.telefono, data_nascita = NEW.data_nascita, indirizzo = NEW.indirizzo
      WHERE id = NEW.id_utente;
    END IF;
  END IF;
  INSERT INTO utenti_ruoli (id_utente, ruolo) VALUES (NEW.id_utente, 'giocatore') ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
