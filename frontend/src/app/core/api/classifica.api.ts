import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface ClassificaRow {
  id_squadra: number;
  nome_squadra: string;
  colore_squadra: string;
  logo_url: string | null;
  punti: number; giocate: number; vinte: number; pareggiate: number; perse: number;
  gol_fatti: number; gol_subiti: number; diff_reti: number;
}
export interface Cannoniere { giocatore: string; squadra: string; colore_squadra: string; gol: number; }

@Injectable({ providedIn: 'root' })
export class ClassificaApi {
  private readonly http = inject(HttpClient);
  get(): Observable<{ rows: ClassificaRow[]; cannonieri: Cannoniere[] }> {
    return this.http.get<{ rows: ClassificaRow[]; cannonieri: Cannoniere[] }>('/api/public/classifica');
  }
}
