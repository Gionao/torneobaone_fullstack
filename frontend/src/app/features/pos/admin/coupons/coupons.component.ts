import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Coupon { id: number; code: string; product_type_restriction: string; discount_type: string; discount_value: number; is_used: boolean; }

@Component({
  selector: 'app-coupons',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './coupons.component.html',
  styleUrl: './coupons.component.scss',
})
export class CouponsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly rows = signal<Coupon[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly editingId = signal<number | null>(null);

  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required]],
    product_type_restriction: ['any'],
    discount_type: ['fixed'],
    discount_value: [0],
    is_used: [false],
  });

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ coupons: Coupon[] }>('/api/pos/coupons').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.coupons ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare i coupon.'),
    });
  }
  edit(c: Coupon): void { this.editingId.set(c.id); this.form.patchValue({ code: c.code, product_type_restriction: c.product_type_restriction, discount_type: c.discount_type, discount_value: Number(c.discount_value), is_used: c.is_used }); }
  reset(): void { this.editingId.set(null); this.form.reset({ code: '', product_type_restriction: 'any', discount_type: 'fixed', discount_value: 0, is_used: false }); }
  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    const payload = this.form.getRawValue();
    const id = this.editingId();
    const req = id ? this.http.put(`/api/pos/coupons/${id}`, payload) : this.http.post('/api/pos/coupons', payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({ next: () => { this.reset(); this.load(); }, error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.') });
  }
  async remove(c: Coupon): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Elimina coupon',
      message: `Eliminare il coupon ${c.code}?`,
      confirmText: 'Elimina',
      tone: 'danger',
    });
    if (!ok) return;
    this.http.delete(`/api/pos/coupons/${c.id}`).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.') });
  }
}
