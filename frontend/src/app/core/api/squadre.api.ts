import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface AdminSquadra {
  id: number;
  nome: string;
  stato_approvazione: string;
  stato_iscrizione: string;
  autorizzata: boolean;
  numero_giocatori_previsto: number | null;
  capitano_nome: string | null;
  capitano_cognome: string | null;
  capitano_email: string | null;
  nome_torneo: string | null;
  giocatori: number;
  giocatori_completi: number;
}

export interface SquadraPubblica {
  id: number;
  nome: string;
  colore: string;
  logo_url: string | null;
  numero_giocatori: number;
  punti: number | null;
  posizione: number | null;
}

export interface SquadraDettaglioResponse {
  squadra: any;
  posizione: number | null;
  statistiche: any;
  capitano?: { nome: string; cognome: string } | null;
  giocatori: any[];
  marcatori: any[];
  partite: any[];
}

@Injectable({ providedIn: 'root' })
export class SquadreApi {
  private readonly http = inject(HttpClient);

  // Admin
  list(): Observable<{ squadre: AdminSquadra[] }> { return this.http.get<{ squadre: AdminSquadra[] }>('/api/admin/squadre'); }
  setAuthorization(id: number, autorizzata: boolean, note?: string): Observable<{ ok: boolean }> {
    return this.http.patch<{ ok: boolean }>(`/api/admin/squadre/${id}/autorizzazione`, { autorizzata, note });
  }

  // Public
  listPublic(): Observable<{ squadre: SquadraPubblica[] }> {
    return this.http.get<{ squadre: SquadraPubblica[] }>('/api/public/squadre');
  }
  detailPublic(id: number): Observable<SquadraDettaglioResponse> {
    return this.http.get<SquadraDettaglioResponse>(`/api/public/squadre/${id}`);
  }
}
