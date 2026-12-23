-- 0015_unifica_edizioni
-- Unifica tornei (dominio torneo) e media_edizioni (dominio archivio) in un'unica tabella canonica: tornei.
-- media_edizioni diventa una VIEW compatibile per non rompere il codice archivio esistente.

BEGIN;

-- 1) Estendi tornei con i campi usati da media_edizioni
ALTER TABLE tornei ADD COLUMN IF NOT EXISTS anno INTEGER;
ALTER TABLE tornei ADD COLUMN IF NOT EXISTS descrizione TEXT;
ALTER TABLE tornei ADD COLUMN IF NOT EXISTS creata_da INTEGER;
ALTER TABLE tornei ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_tornei_creata_da_admin') THEN
    ALTER TABLE tornei ADD CONSTRAINT fk_tornei_creata_da_admin FOREIGN KEY (creata_da) REFERENCES admin(id) ON DELETE SET NULL;
  END IF;
END $$;

UPDATE tornei
   SET anno = COALESCE(anno, EXTRACT(YEAR FROM data_inizio)::int, EXTRACT(YEAR FROM created_at)::int)
 WHERE anno IS NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_tornei_updated_at') THEN
    CREATE TRIGGER trg_tornei_updated_at BEFORE UPDATE ON tornei
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END $$;

-- 2) Migra dati da media_edizioni -> tornei e rimappa riferimenti media_*
DO $$
DECLARE
  r RECORD;
  target_id INTEGER;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='media_edizioni' AND table_type='BASE TABLE') THEN

    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_media_giornate_edizione') THEN
      ALTER TABLE media_giornate DROP CONSTRAINT fk_media_giornate_edizione;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_media_file_edizione') THEN
      ALTER TABLE media_file DROP CONSTRAINT fk_media_file_edizione;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_media_accesso_edizione') THEN
      ALTER TABLE media_accesso_edizione DROP CONSTRAINT fk_media_accesso_edizione;
    END IF;

    FOR r IN SELECT * FROM media_edizioni ORDER BY id LOOP
      SELECT id INTO target_id FROM tornei WHERE id = r.id LIMIT 1;
      IF target_id IS NULL THEN
        SELECT id INTO target_id FROM tornei
         WHERE lower(nome) = lower(r.nome)
           AND COALESCE(anno, EXTRACT(YEAR FROM data_inizio)::int) = r.anno
         LIMIT 1;
      END IF;

      IF target_id IS NULL THEN
        INSERT INTO tornei (nome, anno, descrizione, data_inizio, data_fine, attivo, creata_da, created_at, updated_at)
        VALUES (r.nome, r.anno, r.descrizione, r.data_inizio, r.data_fine, r.attiva, r.creata_da, r.created_at, r.updated_at)
        RETURNING id INTO target_id;
      ELSE
        UPDATE tornei SET
          anno = COALESCE(anno, r.anno),
          descrizione = COALESCE(descrizione, r.descrizione),
          creata_da = COALESCE(creata_da, r.creata_da),
          updated_at = GREATEST(updated_at, r.updated_at)
        WHERE id = target_id;
      END IF;

      IF target_id <> r.id THEN
        UPDATE media_giornate SET id_edizione = target_id WHERE id_edizione = r.id;
        UPDATE media_file SET id_edizione = target_id WHERE id_edizione = r.id;
        UPDATE media_accesso_edizione SET id_edizione = target_id WHERE id_edizione = r.id;
      END IF;
    END LOOP;

    DROP TABLE media_edizioni;
  END IF;
END $$;

-- 3) Ricrea FK verso tornei (id_edizione ora punta a tornei.id)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_media_giornate_edizione') THEN
    ALTER TABLE media_giornate ADD CONSTRAINT fk_media_giornate_edizione
      FOREIGN KEY (id_edizione) REFERENCES tornei(id) ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_media_file_edizione') THEN
    ALTER TABLE media_file ADD CONSTRAINT fk_media_file_edizione
      FOREIGN KEY (id_edizione) REFERENCES tornei(id) ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_media_accesso_edizione') THEN
    ALTER TABLE media_accesso_edizione ADD CONSTRAINT fk_media_accesso_edizione
      FOREIGN KEY (id_edizione) REFERENCES tornei(id) ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- 4) VIEW di compatibilità: il codice archivio continua a usare media_edizioni
CREATE OR REPLACE VIEW media_edizioni AS
SELECT
  id,
  nome,
  anno,
  descrizione,
  data_inizio,
  data_fine,
  attivo AS attiva,
  creata_da,
  created_at,
  updated_at
FROM tornei;

CREATE OR REPLACE FUNCTION media_edizioni_view_ins() RETURNS trigger AS $$
DECLARE v_id INTEGER;
BEGIN
  INSERT INTO tornei (nome, anno, descrizione, data_inizio, data_fine, attivo, creata_da)
  VALUES (NEW.nome, NEW.anno, NEW.descrizione, NEW.data_inizio, NEW.data_fine, COALESCE(NEW.attiva, TRUE), NEW.creata_da)
  RETURNING id INTO v_id;
  NEW.id := v_id;
  NEW.created_at := CURRENT_TIMESTAMP;
  NEW.updated_at := CURRENT_TIMESTAMP;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION media_edizioni_view_upd() RETURNS trigger AS $$
BEGIN
  UPDATE tornei SET
    nome = NEW.nome,
    anno = NEW.anno,
    descrizione = NEW.descrizione,
    data_inizio = NEW.data_inizio,
    data_fine = NEW.data_fine,
    attivo = NEW.attiva,
    updated_at = CURRENT_TIMESTAMP
  WHERE id = OLD.id;
  NEW.updated_at := CURRENT_TIMESTAMP;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION media_edizioni_view_del() RETURNS trigger AS $$
BEGIN
  DELETE FROM tornei WHERE id = OLD.id;
  RETURN OLD;
END; $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS media_edizioni_ins ON media_edizioni;
CREATE TRIGGER media_edizioni_ins INSTEAD OF INSERT ON media_edizioni
FOR EACH ROW EXECUTE FUNCTION media_edizioni_view_ins();

DROP TRIGGER IF EXISTS media_edizioni_upd ON media_edizioni;
CREATE TRIGGER media_edizioni_upd INSTEAD OF UPDATE ON media_edizioni
FOR EACH ROW EXECUTE FUNCTION media_edizioni_view_upd();

DROP TRIGGER IF EXISTS media_edizioni_del ON media_edizioni;
CREATE TRIGGER media_edizioni_del INSTEAD OF DELETE ON media_edizioni
FOR EACH ROW EXECUTE FUNCTION media_edizioni_view_del();

COMMIT;
