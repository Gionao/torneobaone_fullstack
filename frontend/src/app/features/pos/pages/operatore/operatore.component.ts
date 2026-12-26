import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Ingredient { id: number; name: string; is_removable: boolean; is_extra: boolean; extra_price: number; }
interface Product { id: number; name: string; price: number; category_name: string; department: string; ingredients?: Ingredient[]; }
interface CartModification { ingredient_id: number; name: string; action: 'removed' | 'added'; extra_price: number; }
interface CartItem { product: Product; quantity: number; note: string; modifications: CartModification[]; unitTotal: number; }

@Component({
  selector: 'app-operatore',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe],
  templateUrl: './operatore.component.html',
  styleUrl: './operatore.component.scss',
})
export class OperatoreComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly products = signal<Product[]>([]);
  readonly orders = signal<any[]>([]);
  readonly cart = signal<CartItem[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly lastOrder = signal<{ id: number; dailyNumber: number } | null>(null);
  readonly customerName = signal('');
  readonly tableNumber = signal('');
  readonly isTakeaway = signal(false);
  readonly covers = signal(1);
  readonly isStaffOrder = signal(false);
  readonly showStaffConfirm = signal(false);

  readonly customizing = signal<Product | null>(null);
  readonly removedIds = signal<number[]>([]);
  readonly addedIds = signal<number[]>([]);

  readonly total = computed(() => this.cart().reduce((s, i) => s + i.unitTotal * i.quantity, 0));

  readonly productsByCategory = computed(() => {
    const map = new Map<string, Product[]>();
    for (const p of this.products()) {
      const key = p.category_name || 'Altro';
      const arr = map.get(key) ?? [];
      arr.push(p);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([name, products]) => ({ name, products }));
  });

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
    const ings = p.ingredients ?? [];
    if (ings.length > 0) {
      this.customizing.set(p);
      this.removedIds.set([]);
      this.addedIds.set([]);
      return;
    }
    this.addToCart(p, []);
  }

  private sameMods(a: CartModification[], b: CartModification[]): boolean {
    if (a.length !== b.length) return false;
    const key = (m: CartModification) => `${m.action}:${m.ingredient_id}`;
    const sa = a.map(key).sort().join('|');
    const sb = b.map(key).sort().join('|');
    return sa === sb;
  }

  private addToCart(p: Product, modifications: CartModification[]): void {
    const items = [...this.cart()];
    const found = items.find(i => i.product.id === p.id && !i.note && this.sameMods(i.modifications, modifications));
    if (found) found.quantity += 1;
    else {
      const extra = modifications.reduce((s, m) => s + (m.action === 'added' ? m.extra_price : 0), 0);
      items.push({ product: p, quantity: 1, note: '', modifications, unitTotal: Number(p.price) + extra });
    }
    this.cart.set(items);
  }

  toggleRemoved(ing: Ingredient): void {
    const cur = this.removedIds();
    this.removedIds.set(cur.includes(ing.id) ? cur.filter(x => x !== ing.id) : [...cur, ing.id]);
  }
  toggleAdded(ing: Ingredient): void {
    const cur = this.addedIds();
    this.addedIds.set(cur.includes(ing.id) ? cur.filter(x => x !== ing.id) : [...cur, ing.id]);
  }
  confirmCustomization(): void {
    const p = this.customizing();
    if (!p) return;
    const mods: CartModification[] = [];
    for (const ing of (p.ingredients ?? [])) {
      if (this.removedIds().includes(ing.id) && ing.is_removable) mods.push({ ingredient_id: ing.id, name: ing.name, action: 'removed', extra_price: 0 });
      if (this.addedIds().includes(ing.id)) mods.push({ ingredient_id: ing.id, name: ing.name, action: 'added', extra_price: Number(ing.extra_price ?? 0) });
    }
    this.addToCart(p, mods);
    this.closeCustomization();
  }
  closeCustomization(): void { this.customizing.set(null); this.removedIds.set([]); this.addedIds.set([]); }
  modLabel(i: CartItem): string { return i.modifications.map(m => (m.action === 'removed' ? `Senza ${m.name}` : `+ ${m.name}`)).join(', '); }

  inc(i: CartItem): void { i.quantity++; this.cart.set([...this.cart()]); }
  dec(i: CartItem): void { i.quantity--; this.cart.set(this.cart().filter(x => x.quantity > 0)); }
  remove(i: CartItem): void { this.cart.set(this.cart().filter(x => x !== i)); }
  clear(): void { this.cart.set([]); this.customerName.set(''); this.tableNumber.set(''); this.isTakeaway.set(false); this.covers.set(1); this.isStaffOrder.set(false); this.showStaffConfirm.set(false); }

  requestSubmit(): void {
    if (this.cart().length === 0 || this.saving()) return;
    if (this.isStaffOrder()) {
      this.showStaffConfirm.set(true);
      return;
    }
    this.submit();
  }

  confirmStaffSubmit(): void {
    this.showStaffConfirm.set(false);
    this.submit();
  }

  cancelStaffConfirm(): void {
    this.showStaffConfirm.set(false);
  }

  submit(): void {
    if (this.cart().length === 0) return;
    this.saving.set(true); this.error.set(''); this.lastOrder.set(null);
    const payload = {
      customer_name: this.customerName(),
      table_number: this.tableNumber() || null,
      is_takeaway: this.isTakeaway(),
      covers: Number(this.covers() || 1),
      is_staff: this.isStaffOrder(),
      items: this.cart().map(i => ({
        product_id: i.product.id,
        quantity: i.quantity,
        item_note: i.note || null,
        modifications: i.modifications.map(m => ({ ingredient_id: m.ingredient_id, action: m.action })),
      })),
    };
    this.http.post<{ order: any; tracking_token?: string }>('/api/pos/orders', payload).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (res) => {
        if (res.order?.id) this.lastOrder.set({ id: res.order.id, dailyNumber: res.order.daily_number });
        this.clear();
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Invio ordine non riuscito.'),
    });
  }

  setStatus(order: any, status: string): void {
    this.http.patch(`/api/pos/orders/${order.id}/status`, { status }).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? 'Aggiornamento non riuscito.') });
  }
  async cancel(order: any): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Annulla ordine',
      message: `Annullare l’ordine #${order.daily_number}?`,
      confirmText: 'Annulla ordine',
      cancelText: 'Indietro',
      tone: 'danger',
    });
    if (!ok) return;
    this.http.post(`/api/pos/orders/${order.id}/cancel`, {}).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? 'Annullamento non riuscito.') });
  }
}
