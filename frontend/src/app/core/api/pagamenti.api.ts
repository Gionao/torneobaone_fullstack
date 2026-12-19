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

@Injectable({ providedIn: 'root' })
export class PagamentiApi {
  private readonly http = inject(HttpClient);
  listOwn(): Observable<CaptainPaymentSummary> {
    return this.http.get<CaptainPaymentSummary>('/api/capitano/pagamenti');
  }
}
