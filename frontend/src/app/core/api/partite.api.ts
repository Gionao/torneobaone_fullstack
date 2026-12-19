import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface PartitaPubblica {
  id: number;
  data_ora: string | null;
  campo: string | null;
  gol_casa: number | null;
  gol_osp: number | null;
  shootout_casa: number | null;
  shootout_osp: number | null;
  giocata: boolean;
  note: string | null;
  fase_nome?: string;
  nome_casa?: string; nome_osp?: string;
  colore_casa?: string; colore_osp?: string;
  logo_casa?: string | null; logo_osp?: string | null;
  id_casa?: number; id_ospite?: number;
  casa?: string; ospite?: string;
  fase?: string;
}

export interface EventoPubblico {
  id: number;
  id_squadra: number;
  tipo: string;
  minuto: number | null;
  giocatore_display?: string | null;
  nome_squadra?: string;
  colore_squadra?: string;
}

export interface PartitaDettaglioResponse {
  partita: PartitaPubblica & { id_squadra_casa: number; id_squadra_osp: number; fase_nome: string; nome_casa: string; nome_osp: string; colore_casa: string; colore_osp: string; logo_casa: string | null; logo_osp: string | null };
  eventi: EventoPubblico[];
  gol_casa: EventoPubblico[];
  gol_osp: EventoPubblico[];
  ammonizioni: EventoPubblico[];
  espulsioni: EventoPubblico[];
  mvp: EventoPubblico[];
}

export interface LiveResponse {
  partita: (PartitaPubblica & { id_casa: number; id_ospite: number; casa: string; ospite: string; logo_casa: string | null; logo_ospite: string | null; fase: string }) | null;
  eventi: EventoPubblico[];
  gol_casa: number;
  gol_osp: number;
}

@Injectable({ providedIn: 'root' })
export class PartiteApi {
  private readonly http = inject(HttpClient);
  listCalendario(): Observable<{ partite: any[]; totale: number; fasi: string[] }> {
    return this.http.get<{ partite: any[]; totale: number; fasi: string[] }>('/api/public/calendario');
  }
  getDetail(id: number): Observable<PartitaDettaglioResponse> {
    return this.http.get<PartitaDettaglioResponse>(`/api/public/partite/${id}`);
  }
  getLive(): Observable<LiveResponse> {
    return this.http.get<LiveResponse>('/api/public/live');
  }
}
