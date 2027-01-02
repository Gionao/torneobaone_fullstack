-- 0017_limite_dodici_giocatori.sql
-- Alza il limite giocatori per squadra da 10 a 12 (totale righe in tabella giocatori, capitano incluso).
-- Mantiene nome funzione/trigger esistenti per compatibilita'; aggiorna solo il corpo e il messaggio.
-- Rollback manuale: ripristinare il corpo funzione con limite 10 (come in 0008_triggers.sql).

CREATE OR REPLACE FUNCTION guard_max_dieci_giocatori() RETURNS trigger AS $$
DECLARE n integer;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.id_squadra = OLD.id_squadra THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(7002, NEW.id_squadra);
  SELECT count(*) INTO n FROM giocatori WHERE id_squadra = NEW.id_squadra;
  IF n >= 12 THEN
    RAISE EXCEPTION 'Una squadra può avere al massimo 12 giocatori' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
