-- Verifica vincoli auth senza lasciare dati: eseguire su un DB migrato con psql.
BEGIN;
DO $$
DECLARE
  u1 INTEGER;
  u2 INTEGER;
  captain_id INTEGER;
  tournament1 SMALLINT;
  tournament2 SMALLINT;
  family UUID := gen_random_uuid();
  refresh1 UUID := gen_random_uuid();
  refresh2 UUID := gen_random_uuid();
  suffix TEXT := replace(gen_random_uuid()::text, '-', '');
BEGIN
  INSERT INTO utenti (username, token_version)
    VALUES ('verify_' || suffix, 1) RETURNING id INTO u1;
  INSERT INTO utenti (username, token_version)
    VALUES ('verify2_' || suffix, 1) RETURNING id INTO u2;

  -- Più ruoli, inclusi ruoli futuri, sono assegnabili alla stessa identità.
  INSERT INTO utenti_ruoli (id_utente, ruolo) VALUES
    (u1, 'giocatore'), (u1, 'arbitro_futuro');
  IF (SELECT count(*) FROM utenti_ruoli WHERE id_utente = u1) <> 2 THEN
    RAISE EXCEPTION 'assegnazioni multiple di ruolo non supportate';
  END IF;

  BEGIN
    INSERT INTO utenti (username, token_version) VALUES ('VERIFY_' || suffix, 1);
    RAISE EXCEPTION 'mancata unicità case-insensitive username';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  INSERT INTO tornei (nome) VALUES ('verify_' || suffix) RETURNING id INTO tournament1;
  INSERT INTO tornei (nome) VALUES ('verify2_' || suffix) RETURNING id INTO tournament2;
  INSERT INTO capitani (nome, cognome, email, password_hash)
    VALUES ('Verify', 'Captain', 'verify_' || suffix || '@example.invalid', 'not-a-login-hash')
    RETURNING id INTO captain_id;

  -- Uno stesso capitano può avere una squadra per ciascun torneo.
  INSERT INTO squadre (nome, id_capitano, id_torneo, attiva) VALUES
    ('verify_' || suffix, captain_id, tournament1, TRUE),
    ('verify2_' || suffix, captain_id, tournament2, TRUE);

  -- Ma non due assegnazioni attive nello stesso contesto torneo.
  BEGIN
    INSERT INTO squadre (nome, id_capitano, id_torneo, attiva)
      VALUES ('verify3_' || suffix, captain_id, tournament1, TRUE);
    RAISE EXCEPTION 'mancato vincolo capitano attivo per torneo';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  -- Il refresh subject è l'ID canonico, supporta il kind giocatore e hash univoci.
  INSERT INTO auth_refresh_tokens
    (id, family_id, subject_kind, subject_id, token_hash, expires_at)
    VALUES (refresh1, family, 'giocatore', u1, repeat('a', 64), now() + interval '1 day');
  INSERT INTO auth_refresh_tokens
    (id, family_id, subject_kind, subject_id, token_hash, expires_at)
    VALUES (refresh2, family, 'giocatore', u1, repeat('b', 64), now() + interval '1 day');
  UPDATE auth_refresh_tokens SET revoked_at = now(), replaced_by = refresh2 WHERE id = refresh1;
  IF NOT EXISTS (SELECT 1 FROM auth_refresh_tokens
                  WHERE id = refresh1 AND revoked_at IS NOT NULL AND replaced_by = refresh2)
     OR (SELECT count(*) FROM auth_refresh_tokens WHERE family_id = family) <> 2 THEN
    RAISE EXCEPTION 'rotazione, famiglia o revoca refresh non persistite';
  END IF;
  UPDATE auth_refresh_tokens SET revoked_at = now()
    WHERE family_id = family AND revoked_at IS NULL;
  IF (SELECT count(*) FROM auth_refresh_tokens
       WHERE family_id = family AND revoked_at IS NOT NULL) <> 2 THEN
    RAISE EXCEPTION 'revoca dell''intera famiglia refresh non supportata';
  END IF;

  BEGIN
    INSERT INTO auth_refresh_tokens
      (family_id, subject_kind, subject_id, token_hash, expires_at)
      VALUES (family, 'giocatore', u1, repeat('a', 64), now() + interval '1 day');
    RAISE EXCEPTION 'hash refresh duplicato accettato';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO utenti (token_version) VALUES (-1);
    RAISE EXCEPTION 'mancato vincolo token_version non negativa';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  IF NOT EXISTS (SELECT 1 FROM utenti WHERE id = u2) THEN
    RAISE EXCEPTION 'identità canonica non inserita';
  END IF;
END;
$$;
ROLLBACK;
