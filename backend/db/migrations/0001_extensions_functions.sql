-- Funzioni di supporto
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  -- le colonne storiche usano nomi diversi (updated_at / modificato_at)
  IF to_jsonb(NEW) ? 'updated_at' THEN
    NEW := jsonb_populate_record(NEW, jsonb_build_object('updated_at', now()));
  END IF;
  IF to_jsonb(NEW) ? 'modificato_at' THEN
    NEW := jsonb_populate_record(NEW, jsonb_build_object('modificato_at', now()));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
