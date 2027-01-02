-- 0019_eventi_partita_created_at.sql
-- Aggiunge created_at a eventi_partita per audit/anti-doppione (A4). Non modifica dati esistenti.
-- Rollback manuale: ALTER TABLE eventi_partita DROP COLUMN IF EXISTS created_at;

ALTER TABLE eventi_partita ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
