import { StaffSector } from './area.model';

export type TorneoRole = 'amministratore' | 'segreteria';
export type PartiteRole = 'gestore' | 'telecronista';
export type PosRole = 'amministratore' | 'operatore' | 'bar' | 'cucina';
export type ArchivioRole = 'amministratore' | 'editor' | 'uploader';

export interface RoleBySector {
  torneo: TorneoRole;
  partite: PartiteRole;
  pos: PosRole;
  archivio: ArchivioRole;
}

export type StaffAssignments = Partial<{ [S in StaffSector]: RoleBySector[S] }>;
