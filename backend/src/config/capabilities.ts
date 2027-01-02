import { Sector } from './roles';

/** Specchio di STAFF_ROLE_CAPABILITIES (includes/staff_authorization.php). Le capability non sono mai salvate a DB. */
export const ROLE_CAPABILITIES: Record<Sector, Record<string, readonly string[]>> = {
  torneo: {
    amministratore: [
      'admin.dashboard', 'torneo.teams', 'torneo.players', 'torneo.registrations',
      'torneo.payments', 'torneo.payment_methods', 'torneo.staff',
      'partite.manage', 'partite.delete', 'partite.eventi', 'partite.risultato', 'partite.voti',
    ],
    segreteria: ['admin.dashboard', 'torneo.teams', 'torneo.players', 'torneo.registrations', 'torneo.payments'],
  },
  partite: {
    gestore: ['partite.manage', 'partite.delete', 'partite.staff', 'partite.eventi', 'partite.risultato', 'partite.voti'],
    telecronista: ['partite.limited', 'partite.eventi', 'partite.risultato', 'partite.voti'],
  },
  pos: {
    amministratore: ['pos.admin', 'pos.operator', 'pos.bar', 'pos.kitchen', 'pos.menu', 'pos.coupons', 'pos.users', 'pos.statistics', 'pos.history'],
    operatore: ['pos.operator', 'pos.history'],
    bar: ['pos.bar'],
    cucina: ['pos.kitchen'],
  },
  archivio: {
    amministratore: ['archivio.admin', 'archivio.view', 'archivio.upload', 'archivio.structure', 'archivio.trash', 'archivio.users', 'archivio.settings'],
    editor: ['archivio.editor', 'archivio.view', 'archivio.structure'],
    uploader: ['archivio.uploader', 'archivio.view', 'archivio.upload'],
  },
};

export const ALL_CAPABILITIES: readonly string[] = Array.from(
  new Set(Object.values(ROLE_CAPABILITIES).flatMap((byRole) => Object.values(byRole).flat())),
);

export type Assignments = Partial<Record<Sector, { role: string; stationName: string | null }>>;

export function capabilitiesFor(assignments: Assignments, isSuperAdmin: boolean): string[] {
  if (isSuperAdmin) return [...ALL_CAPABILITIES];
  const out = new Set<string>();
  for (const [sector, a] of Object.entries(assignments)) {
    if (!a) continue;
    for (const cap of ROLE_CAPABILITIES[sector as Sector]?.[a.role] ?? []) out.add(cap);
  }
  return [...out];
}
