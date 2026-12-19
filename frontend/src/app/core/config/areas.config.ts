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

/** Ordine stabile usato da selettore area, navigazione e shell privata. */
export const AREA_ORDER: readonly Area[] = ['admin', 'pos', 'archivio', 'capitano', 'giocatore'];

export function isArea(value: unknown): value is Area {
  return typeof value === 'string' && (AREA_ORDER as readonly string[]).includes(value);
}

/** Ricava l'area dal primo segmento dell'URL (es. /admin/squadre -> admin). */
export function areaFromUrl(url: string): Area | null {
  const first = url.split(/[?#]/, 1)[0].split('/').filter(Boolean)[0];
  return isArea(first) ? first : null;
}
