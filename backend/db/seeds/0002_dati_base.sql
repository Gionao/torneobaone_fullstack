INSERT INTO fasi (nome, ordine)
SELECT v.nome, v.ordine FROM (VALUES
 ('Girone',1),('Playoff',2),('Semifinale',3),('Finale 3°/4°',4),('Finale 1°/2°',5)
) AS v(nome, ordine)
WHERE NOT EXISTS (SELECT 1 FROM fasi);

INSERT INTO tipi_documento (codice, nome) VALUES
 ('privacy','Informativa privacy'),
 ('regolamento','Regolamento del torneo'),
 ('liberatoria_foto','Liberatoria foto e video')
ON CONFLICT (codice) DO UPDATE SET nome = EXCLUDED.nome;

INSERT INTO documenti (id_tipo, versione, titolo, url_file, data_pubblicazione)
SELECT t.id, 1, t.nome, NULL, CURRENT_DATE FROM tipi_documento t
WHERE t.codice IN ('privacy','regolamento','liberatoria_foto')
  AND NOT EXISTS (SELECT 1 FROM documenti d WHERE d.id_tipo = t.id);

INSERT INTO impostazioni (chiave, valore, descrizione) VALUES
 ('quota_iscrizione_default','200.00','Quota standard di iscrizione per squadra')
ON CONFLICT (chiave) DO UPDATE SET valore = EXCLUDED.valore, descrizione = EXCLUDED.descrizione;

INSERT INTO pos_settings ("key", value, label) VALUES
 ('cover_fee','1.50','Prezzo coperto (€)'),
 ('takeaway_fee','1.00','Costo asporto (€)')
ON CONFLICT ("key") DO UPDATE SET label = EXCLUDED.label;
