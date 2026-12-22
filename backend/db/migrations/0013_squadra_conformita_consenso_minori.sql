-- 0013_squadra_conformita_consenso_minori.sql
-- Workflow "conformita squadra prima del torneo":
-- - estende stato_approvazione squadra (non_conforme, esclusa)
-- - aggiunge checklist finale staff
-- - estende autorizzazioni_cartacee per consenso scritto minorenne (stati/timestamp/chi/PDF)
-- Migrazione idempotente dove possibile; eseguita in transazione dal runner.

-- -----------------------------------------------------------------------------
-- 1) Squadre: estensione stato_approvazione
-- -----------------------------------------------------------------------------
DO $$
DECLARE c text;
BEGIN
  SELECT con.conname INTO c
  FROM pg_constraint con
  WHERE con.conrelid = 'squadre'::regclass
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) LIKE '%stato_approvazione%'
    AND pg_get_constraintdef(con.oid) LIKE '%in_attesa%'
    AND con.conname <> 'chk_squadre_stato_approvazione';
  IF c IS NOT NULL THEN
    EXECUTE format('ALTER TABLE squadre DROP CONSTRAINT %I', c);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_squadre_stato_approvazione' AND conrelid = 'squadre'::regclass
  ) THEN
    ALTER TABLE squadre
      ADD CONSTRAINT chk_squadre_stato_approvazione
      CHECK (stato_approvazione IN ('in_attesa', 'approvata', 'respinta', 'sospesa', 'non_conforme', 'esclusa'));
  END IF;
END $$;

-- Squadre esistenti: devono risultare approvate (nessun blocco retroattivo).
-- Aggiorna solo i record non gia approvati; preserva i dati storici di approvazione quando presenti.
UPDATE squadre
SET stato_approvazione = 'approvata',
    autorizzata = TRUE,
    approvata_at = COALESCE(approvata_at, created_at, now())
WHERE stato_approvazione IS DISTINCT FROM 'approvata';

-- -----------------------------------------------------------------------------
-- 2) Squadre: checklist conformita finale (staff admin/superadmin)
-- -----------------------------------------------------------------------------
ALTER TABLE squadre ADD COLUMN IF NOT EXISTS check_giocatori_ok BOOLEAN NULL;
ALTER TABLE squadre ADD COLUMN IF NOT EXISTS check_pagamento_ok BOOLEAN NULL;
ALTER TABLE squadre ADD COLUMN IF NOT EXISTS check_documenti_minori_ok BOOLEAN NULL;
ALTER TABLE squadre ADD COLUMN IF NOT EXISTS check_note VARCHAR(500) NULL;
ALTER TABLE squadre ADD COLUMN IF NOT EXISTS checked_by INTEGER NULL;
ALTER TABLE squadre ADD COLUMN IF NOT EXISTS checked_at TIMESTAMPTZ NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_squadre_checked_by' AND conrelid = 'squadre'::regclass
  ) THEN
    ALTER TABLE squadre
      ADD CONSTRAINT fk_squadre_checked_by
      FOREIGN KEY (checked_by) REFERENCES admin (id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_squadre_checked_by ON squadre (checked_by);

-- -----------------------------------------------------------------------------
-- 3) Autorizzazioni cartacee minorenni: stati espliciti + tracciamento + PDF
--    Riusa la tabella esistente (coerente con consenso cartaceo per giocatore).
-- -----------------------------------------------------------------------------
DO $$
DECLARE c text;
BEGIN
  SELECT con.conname INTO c
  FROM pg_constraint con
  WHERE con.conrelid = 'autorizzazioni_cartacee'::regclass
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) LIKE '%stato%'
    AND pg_get_constraintdef(con.oid) LIKE '%generata%'
    AND con.conname <> 'chk_aut_cart_stato';
  IF c IS NOT NULL THEN
    EXECUTE format('ALTER TABLE autorizzazioni_cartacee DROP CONSTRAINT %I', c);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_aut_cart_stato' AND conrelid = 'autorizzazioni_cartacee'::regclass
  ) THEN
    ALTER TABLE autorizzazioni_cartacee
      ADD CONSTRAINT chk_aut_cart_stato
      CHECK (stato IN ('generata', 'inviata', 'firmata', 'ricevuta', 'validata', 'autorizzata', 'respinta', 'sostituita'));
  END IF;
END $$;

-- Riferimento al PDF generato (path/storage key).
ALTER TABLE autorizzazioni_cartacee ADD COLUMN IF NOT EXISTS file_path VARCHAR(500) NULL;

-- Timestamp/chi per il workflow cartaceo.
ALTER TABLE autorizzazioni_cartacee ADD COLUMN IF NOT EXISTS generata_at TIMESTAMPTZ NULL;
ALTER TABLE autorizzazioni_cartacee ADD COLUMN IF NOT EXISTS generata_da INTEGER NULL;
ALTER TABLE autorizzazioni_cartacee ADD COLUMN IF NOT EXISTS inviata_at TIMESTAMPTZ NULL;
ALTER TABLE autorizzazioni_cartacee ADD COLUMN IF NOT EXISTS inviata_da INTEGER NULL;
ALTER TABLE autorizzazioni_cartacee ADD COLUMN IF NOT EXISTS firmata_at TIMESTAMPTZ NULL;
ALTER TABLE autorizzazioni_cartacee ADD COLUMN IF NOT EXISTS autorizzata_at TIMESTAMPTZ NULL;
ALTER TABLE autorizzazioni_cartacee ADD COLUMN IF NOT EXISTS autorizzata_da INTEGER NULL;

-- Backfill minimo: le righe esistenti "generate" hanno almeno il timestamp di generazione.
UPDATE autorizzazioni_cartacee
SET generata_at = created_at
WHERE generata_at IS NULL;

-- Allinea i dati legacy "validata" al nuovo tracciamento esplicito "autorizzata" senza perdere audit.
UPDATE autorizzazioni_cartacee
SET autorizzata_at = COALESCE(autorizzata_at, validata_at),
    autorizzata_da = COALESCE(autorizzata_da, validata_da)
WHERE (validata_at IS NOT NULL OR validata_da IS NOT NULL)
  AND (autorizzata_at IS NULL AND autorizzata_da IS NULL);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_aut_cart_generata_da' AND conrelid = 'autorizzazioni_cartacee'::regclass
  ) THEN
    ALTER TABLE autorizzazioni_cartacee
      ADD CONSTRAINT fk_aut_cart_generata_da
      FOREIGN KEY (generata_da) REFERENCES admin (id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_aut_cart_inviata_da' AND conrelid = 'autorizzazioni_cartacee'::regclass
  ) THEN
    ALTER TABLE autorizzazioni_cartacee
      ADD CONSTRAINT fk_aut_cart_inviata_da
      FOREIGN KEY (inviata_da) REFERENCES admin (id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_aut_cart_autorizzata_da' AND conrelid = 'autorizzazioni_cartacee'::regclass
  ) THEN
    ALTER TABLE autorizzazioni_cartacee
      ADD CONSTRAINT fk_aut_cart_autorizzata_da
      FOREIGN KEY (autorizzata_da) REFERENCES admin (id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_aut_cart_generata_da ON autorizzazioni_cartacee (generata_da);
CREATE INDEX IF NOT EXISTS idx_aut_cart_autorizzata_da ON autorizzazioni_cartacee (autorizzata_da);
CREATE INDEX IF NOT EXISTS idx_aut_cart_stato ON autorizzazioni_cartacee (stato);

COMMENT ON COLUMN squadre.stato_approvazione IS 'Workflow approvazione/conformita: in_attesa, approvata, respinta, sospesa, non_conforme, esclusa.';
COMMENT ON COLUMN squadre.check_giocatori_ok IS 'Check finale staff: giocatori/roster conformi.';
COMMENT ON COLUMN squadre.check_pagamento_ok IS 'Check finale staff: pagamento/quota conforme.';
COMMENT ON COLUMN squadre.check_documenti_minori_ok IS 'Check finale staff: consensi/documenti minorenni conformi.';
COMMENT ON COLUMN squadre.check_note IS 'Nota finale staff sulla conformita squadra.';
COMMENT ON COLUMN squadre.checked_by IS 'Admin/superadmin che ha eseguito il check finale.';
COMMENT ON COLUMN squadre.checked_at IS 'Timestamp check finale conformita squadra.';
COMMENT ON COLUMN autorizzazioni_cartacee.file_path IS 'Path/storage key del PDF consenso minorenne generato.';
COMMENT ON COLUMN autorizzazioni_cartacee.stato IS 'Stato consenso cartaceo minorenne: generata, inviata, firmata, ricevuta, validata, autorizzata, respinta, sostituita.';
COMMENT ON COLUMN autorizzazioni_cartacee.generata_at IS 'Timestamp generazione modulo cartaceo.';
COMMENT ON COLUMN autorizzazioni_cartacee.generata_da IS 'Admin/staff che ha generato il modulo cartaceo.';
COMMENT ON COLUMN autorizzazioni_cartacee.inviata_at IS 'Timestamp invio/consegna modulo al genitore/tutore.';
COMMENT ON COLUMN autorizzazioni_cartacee.inviata_da IS 'Admin/staff che ha inviato/consegnato il modulo.';
COMMENT ON COLUMN autorizzazioni_cartacee.firmata_at IS 'Timestamp ricezione conferma firma cartacea.';
COMMENT ON COLUMN autorizzazioni_cartacee.autorizzata_at IS 'Timestamp autorizzazione finale staff.';
COMMENT ON COLUMN autorizzazioni_cartacee.autorizzata_da IS 'Admin/staff che ha autorizzato il consenso cartaceo.';
