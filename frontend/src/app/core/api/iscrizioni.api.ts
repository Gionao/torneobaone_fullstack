import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface DocumentoIscrizione {
  id: number;
  versione: string;
  titolo: string;
  url_file: string | null;
  tipo_codice: string;
  tipo_nome: string;
}

export interface ConfigIscrizione {
  torneo: { id: number; nome: string; data_inizio: string | null; scadenza_iscrizioni: string | null } | null;
  data_inizio: string | null;
  documenti: DocumentoIscrizione[];
}

export interface PlayerRegistration {
  token: string;
  nome: string;
  cognome: string;
  email: string;
  telefono: string;
  data_nascita: string;
  indirizzo: string;
  genitore_nome?: string;
  genitore_cognome?: string;
  genitore_email?: string;
  accetta_privacy: boolean;
  accetta_regolamento: boolean;
  accetta_foto?: boolean;
}

export interface RegistrationResult { ok: boolean; message: string; parentSent?: boolean; }
export interface PlayerInvitePrefill { ok: boolean; giocatore: { nome: string; cognome: string; email: string; nome_squadra: string } }
export interface IscrizioneAdminRow {
  id: number;
  nome: string;
  cognome: string;
  email: string | null;
  stato_iscrizione: string;
  nome_squadra: string;
  stato_email: boolean;
  minorenne: boolean;
}

@Injectable({ providedIn: 'root' })
export class IscrizioniApi {
  private readonly http = inject(HttpClient);
  private readonly publicUrl = '/api/public/iscrizione';

  config(): Observable<ConfigIscrizione> {
    return this.http.get<ConfigIscrizione>(`${this.publicUrl}/config`);
  }

  getInvite(token: string): Observable<PlayerInvitePrefill> {
    return this.http.get<PlayerInvitePrefill>(`${this.publicUrl}/giocatore/${encodeURIComponent(token)}`);
  }

  submitPlayer(data: PlayerRegistration): Observable<RegistrationResult> {
    return this.http.post<RegistrationResult>(`${this.publicUrl}/giocatore`, data);
  }

  verifyEmail(token: string): Observable<RegistrationResult> {
    return this.http.get<RegistrationResult>(`${this.publicUrl}/verifica-email/${encodeURIComponent(token)}`);
  }

  parentConsent(token: string, consents: { accetta_privacy: boolean; accetta_regolamento: boolean; accetta_foto: boolean }): Observable<RegistrationResult> {
    return this.http.post<RegistrationResult>(`${this.publicUrl}/conferma-genitore/${encodeURIComponent(token)}`, consents);
  }

  list(filters: { stato?: string; q?: string } = {}): Observable<{ iscrizioni: IscrizioneAdminRow[] }> {
    let params = new HttpParams();
    if (filters.stato) params = params.set('stato', filters.stato);
    if (filters.q) params = params.set('q', filters.q);
    return this.http.get<{ iscrizioni: IscrizioneAdminRow[] }>('/api/admin/iscrizioni', { params });
  }

  updateStatus(id: number, stato: string): Observable<{ ok: boolean }> {
    return this.http.patch<{ ok: boolean }>(`/api/admin/iscrizioni/${id}`, { stato_iscrizione: stato });
  }
}
