import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

interface Product { id: number; name: string; price: number; category_name: string; department: string; }
interface CartItem { product: Product; quantity: number; note: string; }

@Component({
  selector: 'app-operatore',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe],
  templateUrl: './operatore.component.html',
  styleUrl: './operatore.component.scss',
})
export class OperatoreComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly products = signal<Product[]>([]);
  readonly orders = signal<any[]>([]);
  readonly cart = signal<CartItem[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly customerName = signal('');
  readonly tableNumber = signal('');
  readonly isTakeaway = signal(false);
  readonly covers = signal(1);

  readonly total = computed(() => this.cart().reduce((s, i) => s + i.product.price * i.quantity, 0));

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ products: Product[] }>('/api/pos/products').subscribe({ next: r => this.products.set(r.products ?? []) });
    this.http.get<{ orders: any[] }>('/api/pos/orders/active').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: r => { this.orders.set(r.orders ?? []); this.error.set(''); },
      error: err => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare gli ordini.'),
    });
  }
  add(p: Product): void {
    const items = [...this.cart()];
    const found = items.find(i => i.product.id === p.id && !i.note);
    if (found) found.quantity += 1; else items.push({ product: p, quantity: 1, note: '' });
    this.cart.set(items);
  }
  inc(i: CartItem): void { i.quantity++; this.cart.set([...this.cart()]); }
  dec(i: CartItem): void { i.quantity--; this.cart.set(this.cart().filter(x => x.quantity > 0)); }
  remove(i: CartItem): void { this.cart.set(this.cart().filter(x => x !== i)); }
  clear(): void { this.cart.set([]); this.customerName.set(''); this.tableNumber.set(''); this.isTakeaway.set(false); this.covers.set(1); }

  submit(): void {
    if (this.cart().length === 0) return;
    this.saving.set(true); this.error.set('');
    const payload = {
      customer_name: this.customerName(),
      table_number: this.tableNumber() || null,
      is_takeaway: this.isTakeaway(),
      covers: Number(this.covers() || 1),
      items: this.cart().map(i => ({ product_id: i.product.id, quantity: i.quantity, item_note: i.note || null })),
    };
    this.http.post('/api/pos/orders', payload).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.clear(); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Invio ordine non riuscito.'),
    });
  }

  setStatus(order: any, status: string): void {
    this.http.patch(`/api/pos/orders/${order.id}/status`, { status }).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? 'Aggiornamento non riuscito.') });
  }
  cancel(order: any): void {
    if (!confirm(`Annullare ordine #${order.daily_number}?`)) return;
    this.http.post(`/api/pos/orders/${order.id}/cancel`, {}).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? 'Annullamento non riuscito.') });
  }
}
