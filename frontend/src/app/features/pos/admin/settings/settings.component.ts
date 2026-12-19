import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly saved = signal(false);

  readonly form = this.fb.nonNullable.group({
    cover_fee: ['1.00'],
    takeaway_fee: ['0.50'],
    orders_open: ['1'],
  });

  ngOnInit(): void {
    this.loading.set(true);
    this.http.get<{ settings: Record<string, string> }>('/api/pos/settings').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => this.form.patchValue({
        cover_fee: r.settings?.['cover_fee'] ?? '1.00',
        takeaway_fee: r.settings?.['takeaway_fee'] ?? '0.50',
        orders_open: r.settings?.['orders_open'] ?? '1',
      }),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare le impostazioni.'),
    });
  }

  save(): void {
    this.saving.set(true); this.error.set(''); this.saved.set(false);
    this.http.put('/api/pos/settings', this.form.getRawValue()).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.saved.set(true),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }
}
