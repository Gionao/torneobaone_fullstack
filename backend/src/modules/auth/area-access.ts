import { Area } from '../../config/roles';
import { Principal } from './principal.types';

const PREFIX_AREA: Array<[string, Area]> = [['admin.', 'admin'], ['torneo.', 'admin'], ['partite.', 'admin'], ['pos.', 'pos'], ['archivio.', 'archivio']];

export function hasCapability(p: Principal | undefined, cap: string): boolean {
  return !!p && p.kind === 'staff' && (p.isSuperAdmin || p.capabilities.includes(cap));
}

export function availableAreas(p: Principal): Area[] {
  if (p.kind === 'capitano') return ['capitano'];
  if (p.kind === 'giocatore') return ['giocatore'];
  // L'override di area è esplicito; non dipende dal contenuto della lista capability.
  if (p.isSuperAdmin) return ['admin', 'pos', 'archivio'];
  const areas = new Set<Area>();
  for (const cap of p.capabilities) for (const [prefix, area] of PREFIX_AREA) if (cap.startsWith(prefix)) areas.add(area);
  return [...areas];
}

export const canAccessArea = (p: Principal, area: Area) => availableAreas(p).includes(area);
