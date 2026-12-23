import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

interface Opt { id: number; nome: string; stato_approvazione?: string | null; autorizzata?: boolean | null; }

@Component({
  selector: 'app-partita-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './partita-form.component.html',
  styleUrl: './partita-form.component.scss',
})
export class PartitaFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly id = signal<number | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly squadre = signal<Opt[]>([]);
  readonly fasi = signal<Opt[]>([]);

  readonly form = this.fb.nonNullable.group({
    id_fase: [0, [Validators.required]],
    id_squadra_casa: [0, [Validators.required]],
    id_squadra_osp: [0, [Validators.required]],
    data_ora: [''],
    campo: [''],
    note: [''],
  });

  ngOnInit(): void {
    this.http.get<{ squadre: Opt[] }>('/api/admin/squadre').subscribe({ next: r => this.squadre.set(r.squadre ?? []) });
    this.http.get<{ fasi: Opt[] }>('/api/admin/partite/fasi').subscribe({ next: r => this.fasi.set(r.fasi ?? []) });

    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : null;
    if (id && Number.isSafeInteger(id) && id > 0) {
      this.id.set(id);
      this.loading.set(true);
      this.http.get<{ partita: any }>(`/api/admin/partite/${id}`).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => {
          const p = r.partita;
          const dt = p.data_ora ? new Date(p.data_ora) : null;
          const local = dt ? new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
          this.form.patchValue({
            id_fase: p.id_fase ?? 0,
            id_squadra_casa: p.id_squadra_casa ?? 0,
            id_squadra_osp: p.id_squadra_osp ?? 0,
            data_ora: local,
            campo: p.campo ?? '',
            note: p.note ?? '',
          });
        },
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la partita.'),
      });
    }
  }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    if (!v.id_fase || !v.id_squadra_casa || !v.id_squadra_osp) { this.error.set('Seleziona fase e squadre.'); return; }
    if (v.id_squadra_casa === v.id_squadra_osp) { this.error.set('Le squadre devono essere diverse.'); return; }
    this.saving.set(true); this.error.set('');
    const payload = {
      ...v,
      id_fase: Number(v.id_fase),
      id_squadra_casa: Number(v.id_squadra_casa),
      id_squadra_osp: Number(v.id_squadra_osp),
      data_ora: v.data_ora ? new Date(v.data_ora).toISOString() : null,
    };
    const id = this.id();
    const req = id ? this.http.put(`/api/admin/partite/${id}`, payload) : this.http.post('/api/admin/partite', payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.router.navigateByUrl('/admin/partite'),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }

  selectedTeam(id: number): Opt | undefined {
    return this.squadre().find((s) => s.id === Number(id));
  }
  teamPlayable(s?: Opt | null): boolean {
    return (s?.stato_approvazione ?? '') === 'approvata';
  }
  teamStatusLabel(s?: Opt | null): string {
    const v = s?.stato_approvazione ?? '';
    return ({ in_attesa: 'In attesa', approvata: 'Approvata', respinta: 'Respinta', sospesa: 'Sospesa', non_conforme: 'Non conforme', esclusa: 'Esclusa' } as Record<string, string>)[v] ?? (v || 'Sconosciuto');
  }
  get selectedCasa(): Opt | undefined { return this.selectedTeam(this.form.controls.id_squadra_casa.value); }
  get selectedOsp(): Opt | undefined { return this.selectedTeam(this.form.controls.id_squadra_osp.value); }
}
