import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';
import { PagamentiApi, TeamPaymentSummary } from '@core/api/pagamenti.api';

interface Opt { id: number; nome: string; }

@Component({
  selector: 'app-pagamento-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, DecimalPipe],
  templateUrl: './pagamento-form.component.html',
  styleUrl: './pagamento-form.component.scss',
})
export class PagamentoFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(PagamentiApi);

  readonly id = signal<number | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly squadre = signal<Opt[]>([]);
  readonly metodi = signal<Opt[]>([]);
  readonly selectedSummary = signal<TeamPaymentSummary | null>(null);

  readonly form = this.fb.nonNullable.group({
    id_squadra: [0, [Validators.required]],
    id_metodo_pagamento: [0, [Validators.required]],
    importo: [0, [Validators.required, Validators.min(0.01)]],
    data_pagamento: [new Date().toISOString().slice(0, 10), [Validators.required]],
    stato: ['confermata'],
    note: [''],
  });

  ngOnInit(): void {
    this.http.get<{ squadre: Opt[] }>('/api/admin/squadre').subscribe({ next: r => this.squadre.set(r.squadre ?? []) });
    this.http.get<{ metodi: Opt[] }>('/api/admin/pagamenti/metodi').subscribe({ next: r => this.metodi.set((r.metodi ?? []).filter((m: any) => m.attivo !== false)) });

    this.form.controls.id_squadra.valueChanges.subscribe((value) => this.loadSummary(Number(value)));

    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : null;
    if (id && Number.isSafeInteger(id) && id > 0) {
      this.id.set(id);
      this.loading.set(true);
      this.http.get<{ transazione: any }>(`/api/admin/pagamenti/transazioni/${id}`).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => {
          const t = r.transazione;
          this.form.patchValue({
            id_squadra: t.id_squadra,
            id_metodo_pagamento: t.id_metodo_pagamento,
            importo: Number(t.importo),
            data_pagamento: String(t.data_pagamento).slice(0, 10),
            stato: t.stato ?? 'confermata',
            note: t.note ?? '',
          });
          this.loadSummary(Number(t.id_squadra));
        },
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la transazione.'),
      });
    }
  }

  loadSummary(teamId: number): void {
    if (!Number.isSafeInteger(teamId) || teamId < 1) { this.selectedSummary.set(null); return; }
    this.api.getTeamSummary(teamId).subscribe({
      next: (r) => this.selectedSummary.set(r.squadra ?? null),
      error: () => this.selectedSummary.set(null),
    });
  }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    if (!v.id_squadra || !v.id_metodo_pagamento) { this.error.set('Seleziona squadra e metodo.'); return; }
    this.saving.set(true); this.error.set('');
    const payload = { ...v, id_squadra: Number(v.id_squadra), id_metodo_pagamento: Number(v.id_metodo_pagamento), importo: Number(v.importo) };
    const id = this.id();
    const req = id ? this.http.put(`/api/admin/pagamenti/transazioni/${id}`, payload) : this.http.post('/api/admin/pagamenti/transazioni', payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.router.navigateByUrl('/admin/pagamenti/transazioni'),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }

  payLabel(s: string | null | undefined): string {
    return ({ non_pagato: 'Non pagato', parziale: 'Parziale', pagato: 'Pagato' } as Record<string, string>)[s ?? ''] ?? (s || '-');
  }
}
