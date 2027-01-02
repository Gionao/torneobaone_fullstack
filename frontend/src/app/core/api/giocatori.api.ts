import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface CapitanoTeam {
  id: number;
  nome: string;
  stato_approvazione: 'in_attesa' | 'approvata' | 'respinta' | 'sospesa';
  stato_iscrizione: 'bozza' | 'in_corso' | 'completa';
  autorizzata: boolean;
  numero_giocatori_previsto: number | null;
  nome_torneo: string | null;
}
export interface CapitanoGiocatore {
  id: number;
  nome: string;
  cognome: string;
  email: string | null;
  stato_iscrizione: string;
  email_verificata: boolean;
  numero_maglia?: number | null;
  ruolo?: string;
  is_portiere?: boolean;
  account_attivo?: boolean;
}

@Injectable({ providedIn: 'root' })
export class GiocatoriApi {
  private readonly http = inject(HttpClient);
  private readonly captainUrl = '/api/capitano';

  ownTeam(): Observable<{ squadra: CapitanoTeam | null }> {
    return this.http.get<{ squadra: CapitanoTeam | null }>(`${this.captainUrl}/squadra`);
  }

  registerTeam(nome: string): Observable<{ squadra: Pick<CapitanoTeam, 'id' | 'nome' | 'stato_approvazione'> }> {
    return this.http.post<{ squadra: Pick<CapitanoTeam, 'id' | 'nome' | 'stato_approvazione'> }>(`${this.captainUrl}/squadra`, { nome });
  }

  list(teamId: number): Observable<{ giocatori: CapitanoGiocatore[] }> {
    const params = new HttpParams().set('squadraId', teamId);
    return this.http.get<{ giocatori: CapitanoGiocatore[] }>(`${this.captainUrl}/giocatori`, { params });
  }

  invite(teamId: number, input: { nome: string; cognome: string; email: string }): Observable<{ ok: boolean; message: string }> {
    return this.http.post<{ ok: boolean; message: string }>(`${this.captainUrl}/giocatori`, { ...input, squadraId: teamId });
  }

  updateNumeroMaglia(id: number, numeroMaglia: number | null): Observable<{ ok: boolean; giocatore: CapitanoGiocatore }> {
    return this.http.put<{ ok: boolean; giocatore: CapitanoGiocatore }>(`${this.captainUrl}/giocatori/${id}`, { numero_maglia: numeroMaglia });
  }

  updateIsPortiere(id: number, isPortiere: boolean): Observable<{ ok: boolean; giocatore: CapitanoGiocatore }> {
    return this.http.put<{ ok: boolean; giocatore: CapitanoGiocatore }>(`${this.captainUrl}/giocatori/${id}`, { is_portiere: isPortiere });
  }

  revoke(id: number): Observable<void> {
    return this.http.delete<void>(`${this.captainUrl}/giocatori/${id}`);
  }

  sendActivation(id: number): Observable<{ ok: boolean; message?: string }> {
    return this.http.post<{ ok: boolean; message?: string }>(`${this.captainUrl}/giocatori/${id}/account/attivazione`, {});
  }
}
