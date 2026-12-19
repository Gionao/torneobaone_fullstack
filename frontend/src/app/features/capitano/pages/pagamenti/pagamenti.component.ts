import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CaptainPaymentSummary, PagamentiApi } from '@core/api/pagamenti.api';

@Component({
  selector: 'app-pagamenti',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe, DecimalPipe],
  templateUrl: './pagamenti.component.html',
  styleUrl: './pagamenti.component.scss',
})
export class PagamentiComponent implements OnInit {
  private readonly api = inject(PagamentiApi);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly data = signal<CaptainPaymentSummary | null>(null);

  ngOnInit(): void {
    this.api.listOwn().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (res) => this.data.set(res),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare i pagamenti.'),
    });
  }

  statoLabel(stato: string): string {
    return ({ non_pagato: 'Da pagare', parziale: 'Pagamento parziale', pagato: 'Pagato' } as Record<string, string>)[stato] ?? stato;
  }
  txLabel(stato: string): string {
    return ({ confermata: 'Confermato', in_attesa: 'In attesa', annullata: 'Annullato' } as Record<string, string>)[stato] ?? stato;
  }
}
