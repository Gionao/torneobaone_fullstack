import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

interface Category { id: number; name: string; department: string; sort_order: number; is_active: boolean; }
interface Ingredient { id: number; name: string; is_removable: boolean; is_extra: boolean; extra_price: number; }
interface Product { id: number; name: string; category_id: number; category_name: string; department: string; price: number; description: string | null; is_active: boolean; product_kind: string | null; }

@Component({
  selector: 'app-menu-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DecimalPipe],
  templateUrl: './menu-management.component.html',
  styleUrl: './menu-management.component.scss',
})
export class MenuManagementComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly categories = signal<Category[]>([]);
  readonly ingredients = signal<Ingredient[]>([]);
  readonly products = signal<Product[]>([]);

  readonly categoryForm = this.fb.nonNullable.group({ name: ['', Validators.required], department: ['kitchen'], sort_order: [0] });
  readonly ingredientForm = this.fb.nonNullable.group({ name: ['', Validators.required], is_removable: [true], is_extra: [false], extra_price: [0] });
  readonly productForm = this.fb.nonNullable.group({ name: ['', Validators.required], category_id: [0, Validators.required], price: [0, Validators.required], description: [''], product_kind: [''] });

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ categories: Category[]; ingredients: Ingredient[]; products: Product[] }>('/api/pos/menu')
      .pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => { this.categories.set(r.categories ?? []); this.ingredients.set(r.ingredients ?? []); this.products.set(r.products ?? []); this.error.set(''); },
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare il menu.'),
      });
  }
  addCategory(): void {
    if (this.categoryForm.invalid) return;
    this.http.post('/api/pos/menu/categories', this.categoryForm.getRawValue()).subscribe({ next: () => { this.categoryForm.reset({ name: '', department: 'kitchen', sort_order: 0 }); this.load(); }, error: (err) => this.error.set(err?.error?.message ?? 'Errore salvataggio categoria.') });
  }
  addIngredient(): void {
    if (this.ingredientForm.invalid) return;
    this.http.post('/api/pos/menu/ingredients', this.ingredientForm.getRawValue()).subscribe({ next: () => { this.ingredientForm.reset({ name: '', is_removable: true, is_extra: false, extra_price: 0 }); this.load(); }, error: (err) => this.error.set(err?.error?.message ?? 'Errore salvataggio ingrediente.') });
  }
  addProduct(): void {
    const v = this.productForm.getRawValue();
    if (this.productForm.invalid || !Number(v.category_id)) return;
    this.http.post('/api/pos/menu/products', { ...v, category_id: Number(v.category_id), price: Number(v.price) }).subscribe({ next: () => { this.productForm.reset({ name: '', category_id: 0, price: 0, description: '', product_kind: '' }); this.load(); }, error: (err) => this.error.set(err?.error?.message ?? 'Errore salvataggio prodotto.') });
  }
  deleteProduct(p: Product): void {
    if (!confirm(`Eliminare "${p.name}"?`)) return;
    this.http.delete(`/api/pos/menu/products/${p.id}`).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? 'Eliminazione non riuscita.') });
  }
}
