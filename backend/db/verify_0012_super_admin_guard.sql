-- Eseguire dopo 0012 in un database di verifica. Tutte le modifiche sono annullate.
BEGIN;
DO $$
DECLARE
  protected_user_id INTEGER;
  protected_admin_id INTEGER;
  blocked BOOLEAN;
BEGIN
  SELECT u.id, a.id INTO protected_user_id, protected_admin_id
    FROM utenti u JOIN admin a ON a.id_utente = u.id
    JOIN utenti_ruoli r ON r.id_utente = u.id AND r.ruolo = 'admin'
   WHERE u.attivo AND u.accesso_abilitato AND u.is_super_admin
     AND a.attivo AND a.is_super_admin
   ORDER BY u.id LIMIT 1;
  IF protected_user_id IS NULL THEN
    RAISE EXCEPTION 'Serve almeno un Super Admin effettivo per la verifica';
  END IF;

  -- Lascia temporaneamente un solo Super Admin effettivo, così i test esercitano
  -- proprio il caso limite. Il rollback finale ripristina le righe.
  UPDATE admin SET is_super_admin = FALSE
   WHERE is_super_admin AND id <> protected_admin_id;

  blocked := FALSE;
  BEGIN
    UPDATE utenti SET accesso_abilitato = FALSE WHERE id = protected_user_id;
  EXCEPTION WHEN SQLSTATE 'P0001' THEN blocked := TRUE;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'Disabilitare l''ultimo Super Admin non è stato bloccato'; END IF;

  blocked := FALSE;
  BEGIN
    DELETE FROM utenti_ruoli WHERE id_utente = protected_user_id AND ruolo = 'admin';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN blocked := TRUE;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'Rimuovere il ruolo admin all''ultimo Super Admin non è stato bloccato'; END IF;

  blocked := FALSE;
  BEGIN
    UPDATE admin SET attivo = FALSE WHERE id = protected_admin_id;
  EXCEPTION WHEN SQLSTATE 'P0001' THEN blocked := TRUE;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'Disattivare l''ultimo profilo Super Admin non è stato bloccato'; END IF;
END;
$$;
ROLLBACK;
