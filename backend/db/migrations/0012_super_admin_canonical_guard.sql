-- Il Super Admin effettivo è una identità attiva e abilitata al login,
-- con ruolo admin e profilo admin attivo. Protegge anche gli aggiornamenti diretti
-- a utenti/utenti_ruoli, non soltanto le modifiche alla tabella legacy admin.

CREATE OR REPLACE FUNCTION is_effective_super_admin(p_user_id INTEGER)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1
      FROM utenti u
      JOIN utenti_ruoli r ON r.id_utente = u.id AND r.ruolo = 'admin'
      JOIN admin a ON a.id_utente = u.id
     WHERE u.id = p_user_id
       AND u.attivo AND u.accesso_abilitato AND u.is_super_admin
       AND a.attivo AND a.is_super_admin
  );
$$ LANGUAGE SQL STABLE;

CREATE OR REPLACE FUNCTION count_effective_super_admins(p_excluded_user_id INTEGER DEFAULT NULL)
RETURNS INTEGER AS $$
  SELECT count(*)::INTEGER
    FROM utenti u
   WHERE (p_excluded_user_id IS NULL OR u.id <> p_excluded_user_id)
     AND is_effective_super_admin(u.id);
$$ LANGUAGE SQL STABLE;

-- Sostituisce il conteggio legacy del trigger 0008 con il conteggio delle identità
-- che possono effettivamente autenticarsi come Super Admin.
CREATE OR REPLACE FUNCTION guard_last_super_admin() RETURNS trigger AS $$
DECLARE
  actor_user_id INTEGER;
BEGIN
  IF OLD.is_super_admin OR (TG_OP <> 'DELETE' AND NEW.is_super_admin) THEN
    PERFORM pg_advisory_xact_lock(7001);
  END IF;
  SELECT id_utente INTO actor_user_id FROM admin WHERE id = OLD.id;
  IF actor_user_id IS NOT NULL
     AND is_effective_super_admin(actor_user_id)
     AND (TG_OP = 'DELETE' OR NOT NEW.attivo OR NOT NEW.is_super_admin) THEN
    IF count_effective_super_admins(actor_user_id) = 0 THEN
      RAISE EXCEPTION 'Impossibile disattivare, declassare o eliminare l''ultimo Super Admin attivo'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION guard_last_super_admin_identity() RETURNS trigger AS $$
BEGIN
  IF OLD.is_super_admin OR (TG_OP <> 'DELETE' AND NEW.is_super_admin) THEN
    PERFORM pg_advisory_xact_lock(7001);
  END IF;
  IF is_effective_super_admin(OLD.id)
     AND (TG_OP = 'DELETE' OR NOT NEW.attivo OR NOT NEW.accesso_abilitato OR NOT NEW.is_super_admin) THEN
    IF count_effective_super_admins(OLD.id) = 0 THEN
      RAISE EXCEPTION 'Impossibile disattivare o declassare l''ultimo Super Admin attivo'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION guard_last_super_admin_role() RETURNS trigger AS $$
BEGIN
  IF OLD.ruolo = 'admin' THEN
    PERFORM pg_advisory_xact_lock(7001);
    IF is_effective_super_admin(OLD.id_utente)
       AND (TG_OP = 'DELETE' OR NEW.ruolo <> 'admin' OR NEW.id_utente <> OLD.id_utente) THEN
      IF count_effective_super_admins(OLD.id_utente) = 0 THEN
        RAISE EXCEPTION 'Impossibile rimuovere il ruolo admin all''ultimo Super Admin attivo'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_utenti_keep_super_admin ON utenti;
CREATE TRIGGER trg_utenti_keep_super_admin
  BEFORE UPDATE OR DELETE ON utenti
  FOR EACH ROW EXECUTE FUNCTION guard_last_super_admin_identity();

DROP TRIGGER IF EXISTS trg_utenti_ruoli_keep_super_admin ON utenti_ruoli;
CREATE TRIGGER trg_utenti_ruoli_keep_super_admin
  BEFORE UPDATE OR DELETE ON utenti_ruoli
  FOR EACH ROW EXECUTE FUNCTION guard_last_super_admin_role();
