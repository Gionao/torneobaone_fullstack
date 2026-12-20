import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

interface OrderItem { id: number; quantity: number; unit_price: number; discount_applied: number; status: string; item_note: string | null; product_name: string; product_kind: string | null; }
interface Order { id: number; daily_number: number; customer_name: string; table_number: string | null; is_takeaway: boolean; covers: number; status: string; total_amount: number; created_at: string; was_delivered: boolean; station_name: string | null; }

@Component({
  selector: 'app-stato-ordine',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, DecimalPipe],
  templateUrl: './stato-ordine.component.html',
  styleUrl: './stato-ordine.component.scss',
})
export class StatoOrdineComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);

  readonly code = signal('');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly result = signal<{ order: Order; items: OrderItem[] } | null>(null);

  ngOnInit(): void {
    const q = this.route.snapshot.queryParamMap.get('id') || this.route.snapshot.queryParamMap.get('codice') || this.route.snapshot.queryParamMap.get('token') || this.route.snapshot.queryParamMap.get('t');
    if (q) { this.code.set(q.trim()); this.search(); }
  }

  search(): void {
    const raw = String(this.code() ?? '').trim();
    const id = Number(raw);
    if (!raw || !Number.isSafeInteger(id) || id < 1) { this.error.set('Inserisci un ID ordine valido.'); return; }
    this.loading.set(true); this.error.set(''); this.result.set(null);
    this.http.get<{ order: Order; items: OrderItem[] }>(`/api/public/ordini/${encodeURIComponent(String(id))}`)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (r) => this.result.set(r),
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Ordine non trovato. Controlla l’ID.'),
      });
  }

  statusLabel(s: string): string {
    return ({ pending: 'In attesa', preparing: 'In preparazione', ready: 'Pronto', delivered: 'Consegnato', cancelled: 'Annullato' } as Record<string, string>)[s] ?? s;
  }
  statusClass(s: string): string {
    if (s === 'delivered') return 'ok';
    if (s === 'cancelled') return 'bad';
    if (s === 'ready') return 'ready';
    return 'pending';
  }
}
