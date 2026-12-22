import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface CaptainPaymentSummary {
  squadra: { id: number; nome: string; stato_pagamento: string; quota_iscrizione: number | string } | null;
  totale_pagato: number;
  quota_residua: number;
  transazioni: Array<{
    id: number;
    importo: number | string;
    data_pagamento: string;
    stato: string;
    note: string | null;
    registrato_at: string;
    metodo_nome: string | null;
  }>;
}

export interface TeamPaymentSummary {
  id: number;
  nome: string;
  quota_iscrizione: number;
  totale_versato: number;
  saldo: number;
  stato_pagamento: string | null;
  stato_pagamento_calcolato: 'non_pagato' | 'parziale' | 'pagato';
  saldato: boolean;
}

@Injectable({ providedIn: 'root' })
export class PagamentiApi {
  private readonly http = inject(HttpClient);
  listOwn(): Observable<CaptainPaymentSummary> {
    return this.http.get<CaptainPaymentSummary>('/api/capitano/pagamenti');
  }
  listTeamSummaries(): Observable<{ squadre: TeamPaymentSummary[] }> {
    return this.http.get<{ squadre: TeamPaymentSummary[] }>('/api/admin/pagamenti/squadre');
  }
  getTeamSummary(id: number): Observable<{ squadra: TeamPaymentSummary }> {
    return this.http.get<{ squadra: TeamPaymentSummary }>(`/api/admin/pagamenti/squadre/${id}`);
  }
}
