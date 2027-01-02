export interface Giocatore {
  id: number;
  nome?: string;
  cognome?: string;
  ruolo?: 'Giocatore' | 'Portiere' | 'Capitano' | string;
  is_portiere?: boolean;
  numero_maglia?: number | null;
  id_squadra?: number;
}
