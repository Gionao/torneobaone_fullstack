import { Area } from '../auth/models/area.model';

/** Metadati delle aree private: usati da selettore area, navigazione e redirect post-login. */
export interface AreaMeta { key: Area; label: string; path: string; description: string; }

export const AREAS: Record<Area, AreaMeta> = {
  capitano:  { key: 'capitano',  label: 'Area capitano',   path: '/capitano', description: 'Gestisci squadra, giocatori e pagamenti' },
  giocatore: { key: 'giocatore', label: 'Area giocatore',  path: '/giocatore', description: 'Consulta la tua squadra e le informazioni del torneo' },
  admin:     { key: 'admin',     label: 'Amministrazione', path: '/admin',    description: 'Torneo, squadre, iscrizioni, pagamenti, partite' },
  pos:       { key: 'pos',       label: 'Punto vendita',   path: '/pos',      description: 'Cassa, cucina, bar, menu e coupon' },
  archivio:  { key: 'archivio',  label: 'Archivio media',  path: '/archivio', description: 'Foto e video del torneo' },
};
