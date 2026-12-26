import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Category { id: number; name: string; department: string; sort_order: number; is_active: boolean; }
interface Ingredient { id: number; name: string; is_removable: boolean; is_extra: boolean; extra_price: number; }
interface Product { id: number; name: string; category_id: number; category_name: string; department: string; price: number; description: string | null; is_active: boolean; product_kind: string | null; ingredient_ids?: number[]; }
interface ProductIngredientLink { product_id: number; ingredient_id: number; }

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
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly categories = signal<Category[]>([]);
  readonly ingredients = signal<Ingredient[]>([]);
  readonly products = signal<Product[]>([]);
  readonly selectedIngredientIds = signal<number[]>([]);
  readonly editingProductId = signal<number | null>(null);
  readonly editingCategoryId = signal<number | null>(null);
  readonly editingIngredientId = signal<number | null>(null);

  readonly categoryForm = this.fb.nonNullable.group({ name: ['', Validators.required], department: ['kitchen'], sort_order: [0] });
  readonly ingredientForm = this.fb.nonNullable.group({ name: ['', Validators.required], is_removable: [true], is_extra: [false], extra_price: [0] });
  readonly productForm = this.fb.nonNullable.group({ name: ['', Validators.required], category_id: [0, Validators.required], price: [0, Validators.required], description: [''], product_kind: [''] });

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ categories: Category[]; ingredients: Ingredient[]; products: Product[]; productIngredients?: ProductIngredientLink[] }>('/api/pos/menu')
      .pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => {
          const links = r.productIngredients ?? [];
          const byProduct = new Map<number, number[]>();
          for (const l of links) {
            const arr = byProduct.get(l.product_id) ?? [];
            arr.push(l.ingredient_id);
            byProduct.set(l.product_id, arr);
          }
          this.categories.set(r.categories ?? []);
          this.ingredients.set(r.ingredients ?? []);
          this.products.set((r.products ?? []).map(p => ({ ...p, ingredient_ids: byProduct.get(p.id) ?? [] })));
          this.error.set('');
        },
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare il menu.'),
      });
  }
  saveCategory(): void {
    if (this.categoryForm.invalid) return;
    const id = this.editingCategoryId();
    const req = id
      ? this.http.put(`/api/pos/menu/categories/${id}`, this.categoryForm.getRawValue())
      : this.http.post('/api/pos/menu/categories', this.categoryForm.getRawValue());
    req.subscribe({ next: () => { this.cancelCategoryEdit(); this.load(); }, error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Errore salvataggio categoria.') });
  }
  editCategory(c: Category): void { this.editingCategoryId.set(c.id); this.categoryForm.patchValue({ name: c.name, department: c.department, sort_order: c.sort_order }); }
  cancelCategoryEdit(): void { this.editingCategoryId.set(null); this.categoryForm.reset({ name: '', department: 'kitchen', sort_order: 0 }); }
  async deleteCategory(c: Category): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Elimina categoria', message: `Eliminare la categoria "${c.name}"?`, confirmText: 'Elimina', tone: 'danger' });
    if (!ok) return;
    this.http.delete(`/api/pos/menu/categories/${c.id}`).subscribe({ next: () => { if (this.editingCategoryId() === c.id) this.cancelCategoryEdit(); this.load(); }, error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.') });
  }

  saveIngredient(): void {
    if (this.ingredientForm.invalid) return;
    const id = this.editingIngredientId();
    const req = id
      ? this.http.put(`/api/pos/menu/ingredients/${id}`, this.ingredientForm.getRawValue())
      : this.http.post('/api/pos/menu/ingredients', this.ingredientForm.getRawValue());
    req.subscribe({ next: () => { this.cancelIngredientEdit(); this.load(); }, error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Errore salvataggio ingrediente.') });
  }
  editIngredient(i: Ingredient): void { this.editingIngredientId.set(i.id); this.ingredientForm.patchValue({ name: i.name, is_removable: i.is_removable, is_extra: i.is_extra, extra_price: Number(i.extra_price) }); }
  cancelIngredientEdit(): void { this.editingIngredientId.set(null); this.ingredientForm.reset({ name: '', is_removable: true, is_extra: false, extra_price: 0 }); }
  async deleteIngredient(i: Ingredient): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Elimina ingrediente', message: `Eliminare l'ingrediente "${i.name}"?`, confirmText: 'Elimina', tone: 'danger' });
    if (!ok) return;
    this.http.delete(`/api/pos/menu/ingredients/${i.id}`).subscribe({ next: () => { if (this.editingIngredientId() === i.id) this.cancelIngredientEdit(); this.load(); }, error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.') });
  }
  toggleIngredient(id: number): void {
    const cur = this.selectedIngredientIds();
    this.selectedIngredientIds.set(cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]);
  }
  ingredientName(id: number): string { return this.ingredients().find(i => i.id === id)?.name ?? `#${id}`; }
  ingredientNames(p: Product): string { return (p.ingredient_ids ?? []).map(id => this.ingredientName(id)).join(', '); }

  editProduct(p: Product): void {
    this.editingProductId.set(p.id);
    this.productForm.patchValue({ name: p.name, category_id: p.category_id, price: Number(p.price), description: p.description ?? '', product_kind: p.product_kind ?? '' });
    this.selectedIngredientIds.set([...(p.ingredient_ids ?? [])]);
  }
  cancelEdit(): void {
    this.editingProductId.set(null);
    this.selectedIngredientIds.set([]);
    this.productForm.reset({ name: '', category_id: 0, price: 0, description: '', product_kind: '' });
  }

  saveProduct(): void {
    const v = this.productForm.getRawValue();
    if (this.productForm.invalid || !Number(v.category_id)) return;
    const payload = { ...v, category_id: Number(v.category_id), price: Number(v.price), ingredient_ids: this.selectedIngredientIds() };
    const id = this.editingProductId();
    const req = id ? this.http.put(`/api/pos/menu/products/${id}`, payload) : this.http.post('/api/pos/menu/products', payload);
    req.subscribe({
      next: () => { this.cancelEdit(); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? 'Errore salvataggio prodotto.'),
    });
  }
  async deleteProduct(p: Product): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Elimina prodotto', message: `Eliminare "${p.name}"?`, confirmText: 'Elimina', tone: 'danger' });
    if (!ok) return;
    this.http.delete(`/api/pos/menu/products/${p.id}`).subscribe({ next: () => { if (this.editingProductId() === p.id) this.cancelEdit(); this.load(); }, error: (err) => this.error.set(err?.error?.message ?? 'Eliminazione non riuscita.') });
  }
}
