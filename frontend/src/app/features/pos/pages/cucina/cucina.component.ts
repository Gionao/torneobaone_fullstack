import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-cucina',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './cucina.component.html',
  styleUrl: './cucina.component.scss',
})
export class CucinaComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly orders = signal<any[]>([]);
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.load();
    this.refreshTimer = setInterval(() => this.load(true), 6500);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.http.get<{ orders: any[] }>('/api/pos/orders/active').pipe(finalize(() => { if (!silent) this.loading.set(false); })).subscribe({
      next: (r) => { this.orders.set((r.orders ?? []).map((o: any) => ({ ...o, items: (o.items ?? []).filter((i: any) => i.department === 'kitchen') })).filter((o: any) => o.items.length > 0)); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare gli ordini.'),
    });
  }
  setStatus(order: any, status: string): void {
    this.http.patch(`/api/pos/orders/${order.id}/status`, { status }).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? 'Aggiornamento non riuscito.') });
  }
}
