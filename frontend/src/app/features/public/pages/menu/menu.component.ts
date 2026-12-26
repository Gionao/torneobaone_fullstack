import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';

interface MenuCategory { id: number; name: string; department: string; sort_order: number; }
interface MenuProduct { id: number; name: string; description: string | null; price: number; category_id: number; category_name: string; department: string; sold_qty: number; }
interface MenuGroup { category: MenuCategory; products: MenuProduct[]; }

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [CommonModule, DecimalPipe, RouterLink],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss',
})
export class MenuComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly groups = signal<MenuGroup[]>([]);

  ngOnInit(): void {
    this.http.get<{ categories: MenuCategory[]; products: MenuProduct[] }>('/api/public/menu').subscribe({
      next: (res) => {
        const cats = res.categories ?? [];
        const products = res.products ?? [];
        const byCat = new Map<number, MenuProduct[]>();
        for (const p of products) {
          const arr = byCat.get(p.category_id) ?? [];
          arr.push(p);
          byCat.set(p.category_id, arr);
        }
        this.groups.set(cats.map((c) => ({ category: c, products: byCat.get(c.id) ?? [] })).filter((g) => g.products.length > 0));
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossibile caricare il menù.');
        this.loading.set(false);
      },
    });
  }

  deptLabel(dep: string): string {
    return dep === 'bar' ? 'Bar' : 'Cucina';
  }
}
