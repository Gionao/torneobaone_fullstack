-- 0018_giocatori_flag_portiere.sql
-- Aggiunge flag is_portiere per distinguere i portieri in modo affidabile (capitano puo' essere portiere).
-- Backfill da ruolo='Portiere'. Il trigger mantiene coerenza: Portiere => true, Giocatore => false, Capitano => libero.
-- Rollback manuale: DROP TRIGGER IF EXISTS trg_giocatori_sync_portiere ON giocatori; DROP FUNCTION IF EXISTS sync_giocatori_is_portiere(); ALTER TABLE giocatori DROP COLUMN IF EXISTS is_portiere;

ALTER TABLE giocatori ADD COLUMN IF NOT EXISTS is_portiere BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE giocatori SET is_portiere = TRUE WHERE ruolo = 'Portiere' AND is_portiere = FALSE;

CREATE OR REPLACE FUNCTION sync_giocatori_is_portiere() RETURNS trigger AS $$
BEGIN
  IF NEW.ruolo = 'Portiere' THEN
    NEW.is_portiere := TRUE;
  ELSIF NEW.ruolo = 'Capitano' THEN
    -- il capitano puo' essere anche portiere: il flag e' scelto esplicitamente
    NEW.is_portiere := COALESCE(NEW.is_portiere, FALSE);
  ELSE
    NEW.is_portiere := FALSE;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_giocatori_sync_portiere ON giocatori;
CREATE TRIGGER trg_giocatori_sync_portiere
BEFORE INSERT OR UPDATE ON giocatori
FOR EACH ROW EXECUTE FUNCTION sync_giocatori_is_portiere();
