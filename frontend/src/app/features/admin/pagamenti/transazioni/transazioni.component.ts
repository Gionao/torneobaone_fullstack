import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PagamentiApi, TeamPaymentSummary } from '@core/api/pagamenti.api';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Tx { id: number; id_squadra: number; nome_squadra: string; importo: number; data_pagamento: string; stato: string; note: string | null; metodo_nome: string | null; }

@Component({
  selector: 'app-transazioni',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe, DecimalPipe],
  templateUrl: './transazioni.component.html',
  styleUrl: './transazioni.component.scss',
})
export class TransazioniComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly api = inject(PagamentiApi);
  readonly rows = signal<Tx[]>([]);
  readonly summaries = signal<TeamPaymentSummary[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ transazioni: Tx[] }>('/api/admin/pagamenti/transazioni').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.transazioni ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare le transazioni.'),
    });
    this.api.listTeamSummaries().subscribe({
      next: (r) => this.summaries.set(r.squadre ?? []),
      error: () => { /* riepilogo non bloccante */ },
    });
  }
  async remove(row: Tx): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Elimina transazione', message: `Eliminare la transazione #${row.id} (${row.nome_squadra})?`, confirmText: 'Elimina', tone: 'danger' });
    if (!ok) return;
    this.http.delete(`/api/admin/pagamenti/transazioni/${row.id}`).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.') });
  }
  label(s: string): string { return ({ confermata: 'Confermata', in_attesa: 'In attesa', annullata: 'Annullata' } as Record<string,string>)[s] ?? s; }
  payLabel(s: string | null | undefined): string { return ({ non_pagato: 'Non pagato', parziale: 'Parziale', pagato: 'Pagato' } as Record<string,string>)[s ?? ''] ?? (s || '-'); }
}
