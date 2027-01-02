/** Specchio di includes/staff_authorization.php: ogni guard/menu ragiona per capability, non per ruolo. */
export type Capability =
  // torneo
  | 'admin.dashboard' | 'torneo.teams' | 'torneo.players' | 'torneo.registrations'
  | 'torneo.payments' | 'torneo.payment_methods' | 'torneo.staff'
  // partite
  | 'partite.manage' | 'partite.delete' | 'partite.staff' | 'partite.limited'
  | 'partite.eventi' | 'partite.risultato' | 'partite.voti'
  // pos
  | 'pos.admin' | 'pos.operator' | 'pos.bar' | 'pos.kitchen'
  | 'pos.menu' | 'pos.coupons' | 'pos.users' | 'pos.statistics' | 'pos.history'
  // archivio
  | 'archivio.admin' | 'archivio.editor' | 'archivio.uploader'
  | 'archivio.view' | 'archivio.upload' | 'archivio.structure'
  | 'archivio.trash' | 'archivio.users' | 'archivio.settings';
