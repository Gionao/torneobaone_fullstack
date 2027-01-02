-- 0016_fanta_audit.sql
-- Audit trail per modifiche fanta/partite (eventi, risultato, voti).
-- Crea tabella fanta_audit e indice di lookup.
-- Rollback manuale: DROP TABLE IF EXISTS fanta_audit;

CREATE TABLE IF NOT EXISTS fanta_audit (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  entita TEXT NOT NULL,
  id_entita BIGINT NOT NULL,
  azione TEXT NOT NULL,
  prima JSONB,
  dopo JSONB,
  id_utente INTEGER REFERENCES utenti(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fanta_audit_entita_id_created
  ON fanta_audit (entita, id_entita, created_at);
