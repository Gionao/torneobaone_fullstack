export interface EventoPartita {
  id: number;
  id_partita: number;
  id_giocatore: number | null;
  nome_libero: string | null;
  id_squadra: number;
  tipo: 'gol' | 'gol_autorete' | 'ammonizione' | 'espulsione' | 'doppia_ammonizione' | 'mvp';
  minuto: number | null;
  note: string | null;
}
