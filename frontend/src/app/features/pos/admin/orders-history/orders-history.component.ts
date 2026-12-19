import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-orders-history',
  standalone: true,
  imports: [CommonModule, DatePipe, DecimalPipe],
  templateUrl: './orders-history.component.html',
  styleUrl: './orders-history.component.scss',
})
export class OrdersHistoryComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly rows = signal<any[]>([]);
  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ orders: any[] }>('/api/pos/history').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.orders ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare lo storico.'),
    });
  }
  label(s: string): string { return ({ pending: 'In attesa', preparing: 'In preparazione', ready: 'Pronto', delivered: 'Consegnato', cancelled: 'Annullato' } as Record<string,string>)[s] ?? s; }
}
