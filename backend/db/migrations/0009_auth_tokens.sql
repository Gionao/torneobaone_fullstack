-- Auth JWT unificata (staff + capitani): refresh token ruotati, revocabili, uno per dispositivo/sessione.
CREATE TABLE IF NOT EXISTS auth_refresh_tokens (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id     UUID NOT NULL,                       -- catena di rotazione: se un token riusato -> revoca tutta la famiglia
  subject_kind  TEXT NOT NULL CHECK (subject_kind IN ('staff','capitano')),
  subject_id    INTEGER NOT NULL,
  token_hash    CHAR(64) NOT NULL UNIQUE,            -- SHA-256 del token opaco (mai il token in chiaro)
  user_agent    VARCHAR(255) NULL,
  ip_address    VARCHAR(45) NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL,
  revoked_at    TIMESTAMPTZ NULL,
  replaced_by   UUID NULL REFERENCES auth_refresh_tokens(id) ON DELETE SET NULL
);
CREATE INDEX idx_refresh_subject ON auth_refresh_tokens (subject_kind, subject_id);
CREATE INDEX idx_refresh_family  ON auth_refresh_tokens (family_id);
CREATE INDEX idx_refresh_expires ON auth_refresh_tokens (expires_at);

-- Versione del token: incrementandola si invalidano subito tutti gli access token del soggetto
ALTER TABLE admin    ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE capitani ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
