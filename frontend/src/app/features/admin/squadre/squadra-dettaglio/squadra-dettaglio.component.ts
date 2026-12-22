import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-squadra-dettaglio',
  standalone: true,
  imports: [CommonModule, RouterLink, DecimalPipe],
  templateUrl: './squadra-dettaglio.component.html',
  styleUrl: './squadra-dettaglio.component.scss',
})
export class SquadraDettaglioComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly squadra = signal<any>(null);
  readonly giocatori = signal<any[]>([]);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) { this.error.set('ID squadra non valido.'); return; }
    this.loading.set(true);
    this.http.get<{ squadra: any; giocatori: any[] }>(`/api/admin/squadre/${id}`)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (r) => { this.squadra.set(r.squadra); this.giocatori.set(r.giocatori ?? []); this.error.set(''); },
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la squadra.'),
      });
  }

  statusLabel(v: string): string {
    return ({ in_attesa: 'In attesa', approvata: 'Approvata', respinta: 'Respinta', sospesa: 'Sospesa', non_conforme: 'Non conforme', esclusa: 'Esclusa' } as Record<string, string>)[v] ?? v;
  }
  iscrLabel(v: string): string {
    return ({ non_registrato: 'Non registrato', invitato: 'Invitato', email_da_verificare: 'Email da verificare', in_attesa_genitore: 'Attesa genitore', completo: 'Completo', annullato: 'Annullato' } as Record<string, string>)[v] ?? v;
  }
  paymentLabel(v: string | null | undefined): string {
    return ({ non_pagato: 'Non pagato', parziale: 'Parziale', pagato: 'Pagato' } as Record<string, string>)[v ?? ''] ?? (v || '-');
  }
  checkLabel(v: boolean | null | undefined): string {
    if (v === true) return 'OK';
    if (v === false) return 'No';
    return 'Da verificare';
  }
  checkClass(v: boolean | null | undefined): string {
    if (v === true) return 'complete';
    if (v === false) return 'cancelled';
    return 'pending';
  }
}
