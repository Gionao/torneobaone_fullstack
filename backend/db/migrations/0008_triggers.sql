-- Regole di integrità che in MySQL erano trigger (tradotte in PL/pgSQL)

-- Mai rimuovere/declassare l'ultimo Super Admin attivo
CREATE OR REPLACE FUNCTION guard_last_super_admin() RETURNS trigger AS $$
DECLARE others integer;
BEGIN
  IF OLD.attivo AND OLD.is_super_admin
     AND (TG_OP = 'DELETE' OR NOT NEW.attivo OR NOT NEW.is_super_admin) THEN
    PERFORM pg_advisory_xact_lock(7001);
    SELECT count(*) INTO others FROM admin WHERE attivo AND is_super_admin AND id <> OLD.id;
    IF others = 0 THEN
      RAISE EXCEPTION 'Impossibile disattivare, declassare o eliminare l''ultimo Super Admin attivo'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_admin_keep_super_admin_upd BEFORE UPDATE ON admin
  FOR EACH ROW EXECUTE FUNCTION guard_last_super_admin();
CREATE TRIGGER trg_admin_keep_super_admin_del BEFORE DELETE ON admin
  FOR EACH ROW EXECUTE FUNCTION guard_last_super_admin();

-- Massimo 10 giocatori per squadra
CREATE OR REPLACE FUNCTION guard_max_dieci_giocatori() RETURNS trigger AS $$
DECLARE n integer;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.id_squadra = OLD.id_squadra THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(7002, NEW.id_squadra);
  SELECT count(*) INTO n FROM giocatori WHERE id_squadra = NEW.id_squadra;
  IF n >= 10 THEN
    RAISE EXCEPTION 'Una squadra può avere al massimo 10 giocatori' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_giocatori_max_dieci BEFORE INSERT OR UPDATE ON giocatori
  FOR EACH ROW EXECUTE FUNCTION guard_max_dieci_giocatori();
