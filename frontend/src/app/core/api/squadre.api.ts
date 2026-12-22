import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface AdminSquadra {
  id: number;
  nome: string;
  colore?: string | null;
  logo_url?: string | null;
  stato_approvazione: string;
  stato_iscrizione: string;
  stato_pagamento?: string | null;
  autorizzata: boolean;
  numero_giocatori_previsto: number | null;
  quota_iscrizione?: number | string | null;
  approvazione_note?: string | null;
  check_giocatori_ok?: boolean | null;
  check_pagamento_ok?: boolean | null;
  check_documenti_minori_ok?: boolean | null;
  check_note?: string | null;
  checked_at?: string | null;
  checked_by?: number | null;
  capitano_nome: string | null;
  capitano_cognome: string | null;
  capitano_email: string | null;
  nome_torneo: string | null;
  giocatori: number;
  giocatori_completi: number;
}

export interface TeamCompliancePlayer {
  id: number;
  nome: string;
  cognome: string;
  email: string | null;
  telefono: string | null;
  data_nascita: string | null;
  stato_iscrizione: string | null;
  minorenne: boolean;
  requisiti: {
    dati_completi: boolean;
    consenso_privacy_accettato: boolean;
    consenso_regolamento_accettato: boolean;
    email_prevista: boolean;
    email_verificata: boolean;
  };
  consenso_minorenne_cartaceo: {
    richiesto: boolean;
    stato?: string;
    file_path?: string | null;
    generata_at?: string | null;
    inviata_at?: string | null;
    firmata_at?: string | null;
    ricevuta_at?: string | null;
    autorizzata_at?: string | null;
    autorizzata_da?: number | null;
    autorizzato?: boolean;
  };
  pronto: boolean;
  problemi: string[];
}

export interface TeamComplianceResponse {
  squadra: {
    id: number;
    nome: string;
    stato_approvazione: string;
    autorizzata: boolean;
    attiva: boolean;
    stato_iscrizione: string;
    stato_pagamento: string | null;
    quota_iscrizione: number;
    check_giocatori_ok: boolean | null;
    check_pagamento_ok: boolean | null;
    check_documenti_minori_ok: boolean | null;
    check_note: string | null;
    checked_by: number | null;
    checked_at: string | null;
    approvazione_note: string | null;
  };
  pagamento: {
    quota_iscrizione: number;
    totale_versato: number;
    saldo: number;
    stato_pagamento: string | null;
    stato_pagamento_calcolato: string;
  };
  riepilogo: {
    giocatori_attivi: number;
    giocatori_pronti: number;
    minorenni: number;
    minorenni_con_consenso_autorizzato: number;
    minorenni_senza_consenso_autorizzato: number;
    tutti_giocatori_pronti: boolean;
    pagamento_pronto: boolean;
    documenti_minori_pronti: boolean;
    pronta_sistema: boolean;
  };
  giocatori: TeamCompliancePlayer[];
}

export interface SaveTeamCompliancePayload {
  check_giocatori_ok: boolean;
  check_pagamento_ok: boolean;
  check_documenti_minori_ok: boolean;
  check_note?: string | null;
  stato_approvazione: 'in_attesa' | 'approvata' | 'respinta' | 'sospesa' | 'non_conforme' | 'esclusa';
  autorizzata?: boolean;
  attiva?: boolean;
}

export interface MinorConsentRow {
  id: number;
  id_giocatore: number;
  riferimento: string;
  stato: string;
  file_path: string | null;
  generata_at: string | null;
  inviata_at: string | null;
  firmata_at: string | null;
  ricevuta_at: string | null;
  validata_at: string | null;
  autorizzata_at: string | null;
  validata_da: number | null;
  autorizzata_da: number | null;
  note_staff: string | null;
  created_at: string;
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
  getCompliance(id: number): Observable<TeamComplianceResponse> {
    return this.http.get<TeamComplianceResponse>(`/api/admin/squadre/${id}/conformita`);
  }
  saveCompliance(id: number, payload: SaveTeamCompliancePayload): Observable<{ ok: boolean; squadra: any }> {
    return this.http.put<{ ok: boolean; squadra: any }>(`/api/admin/squadre/${id}/conformita`, payload);
  }
  getMinorConsent(playerId: number): Observable<{ consenso: MinorConsentRow | null }> {
    return this.http.get<{ consenso: MinorConsentRow | null }>(`/api/admin/giocatori/${playerId}/consenso-minore`);
  }
  generateMinorConsent(playerId: number): Observable<{ ok: boolean; consenso: MinorConsentRow }> {
    return this.http.post<{ ok: boolean; consenso: MinorConsentRow }>(`/api/admin/giocatori/${playerId}/consenso-minore/genera`, {});
  }
  markMinorConsent(playerId: number, action: 'inviata' | 'ricevuta' | 'autorizzata', note?: string | null): Observable<{ ok: boolean; consenso: MinorConsentRow }> {
    return this.http.patch<{ ok: boolean; consenso: MinorConsentRow }>(`/api/admin/giocatori/${playerId}/consenso-minore/stato`, { action, note });
  }
  minorConsentWhatsApp(playerId: number): Observable<{ ok: boolean; whatsapp_url: string; consenso: MinorConsentRow | null }> {
    return this.http.get<{ ok: boolean; whatsapp_url: string; consenso: MinorConsentRow | null }>(`/api/admin/giocatori/${playerId}/consenso-minore/whatsapp`);
  }
  minorConsentPdfUrl(playerId: number): string {
    return `/api/admin/giocatori/${playerId}/consenso-minore/pdf`;
  }

  // Public
  listPublic(): Observable<{ squadre: SquadraPubblica[] }> {
    return this.http.get<{ squadre: SquadraPubblica[] }>('/api/public/squadre');
  }
  detailPublic(id: number): Observable<SquadraDettaglioResponse> {
    return this.http.get<SquadraDettaglioResponse>(`/api/public/squadre/${id}`);
  }
}
