INSERT INTO staff_ruoli_area (area, ruolo, descrizione) VALUES
('torneo','amministratore','Gestione generale torneo, squadre, iscrizioni e pagamenti'),
('torneo','segreteria','Iscrizioni e pagamenti, senza amministrazione globale'),
('partite','gestore','Gestione calendario, risultati ed eventi'),
('partite','telecronista','Inserimento eventi e risultati con funzioni limitate'),
('pos','amministratore','Gestione completa del POS, non degli utenti globali'),
('pos','operatore','Cassa e ordini dalla postazione assegnata'),
('pos','bar','Preparazione e gestione ordini bar'),
('pos','cucina','Preparazione e gestione ordini cucina'),
('archivio','amministratore','Gestione completa archivio multimediale'),
('archivio','editor','Organizzazione e modifica media autorizzati'),
('archivio','uploader','Caricamento file nelle edizioni autorizzate')
ON CONFLICT (area, ruolo) DO UPDATE SET descrizione = EXCLUDED.descrizione;
