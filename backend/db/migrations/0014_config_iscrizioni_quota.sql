-- 0014_config_iscrizioni_quota.sql
-- Configurazione torneo: apertura/chiusura iscrizioni e quota iscrizione.

ALTER TABLE tornei ADD COLUMN IF NOT EXISTS apertura_iscrizioni TIMESTAMPTZ NULL;

-- Allinea default quota (valore applicativo configurabile via env QUOTA_ISCRIZIONE).
ALTER TABLE squadre ALTER COLUMN quota_iscrizione SET DEFAULT 200.00;

COMMENT ON COLUMN tornei.apertura_iscrizioni IS 'Data/ora apertura iscrizioni squadre (configurabile).';
COMMENT ON COLUMN tornei.scadenza_iscrizioni IS 'Data/ora chiusura iscrizioni squadre (configurabile).';
COMMENT ON COLUMN squadre.quota_iscrizione IS 'Quota iscrizione squadra (EUR). Default applicativo da env QUOTA_ISCRIZIONE.';
