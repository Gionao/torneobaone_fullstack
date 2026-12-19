/** Specchio di staff_ruoli_area: settori e ruoli ammessi. */
export const SECTORS = ['torneo', 'partite', 'pos', 'archivio'] as const;
export type Sector = (typeof SECTORS)[number];

export const ROLES: Record<Sector, readonly string[]> = {
  torneo: ['amministratore', 'segreteria'],
  partite: ['gestore', 'telecronista'],
  pos: ['amministratore', 'operatore', 'bar', 'cucina'],
  archivio: ['amministratore', 'editor', 'uploader'],
};

/** Chi può assegnare un ruolo: lista vuota = solo Super Admin (ruoli apicali). */
export const ROLE_MANAGERS: Record<Sector, Record<string, readonly string[]>> = {
  torneo: { amministratore: [], segreteria: ['amministratore'] },
  partite: { gestore: [], telecronista: ['gestore'] },
  pos: { amministratore: [], operatore: ['amministratore'], bar: ['amministratore'], cucina: ['amministratore'] },
  archivio: { amministratore: [], editor: ['amministratore'], uploader: ['amministratore'] },
};

export type Area = 'capitano' | 'giocatore' | 'admin' | 'pos' | 'archivio';
