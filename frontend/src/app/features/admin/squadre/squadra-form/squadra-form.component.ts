import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-squadra-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './squadra-form.component.html',
  styleUrl: './squadra-form.component.scss',
})
export class SquadraFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly id = signal<number | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.maxLength(80)]],
    colore: ['#1a3a5c', [Validators.required]],
    quota_iscrizione: [200],
    numero_giocatori_previsto: [8],
    stato_approvazione: ['in_attesa'],
    autorizzata: [false],
    attiva: [false],
    approvazione_note: [''],
  });

  ngOnInit(): void {
    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : null;
    if (id && Number.isSafeInteger(id) && id > 0) {
      this.id.set(id);
      this.loading.set(true);
      this.http.get<{ squadra: any }>(`/api/admin/squadre/${id}`).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => {
          const s = r.squadra;
          this.form.patchValue({
            nome: s.nome ?? '',
            colore: s.colore ?? '#1a3a5c',
            quota_iscrizione: Number(s.quota_iscrizione ?? 200),
            numero_giocatori_previsto: Number(s.numero_giocatori_previsto ?? 8),
            stato_approvazione: s.stato_approvazione ?? 'in_attesa',
            autorizzata: !!s.autorizzata,
            attiva: !!s.attiva,
            approvazione_note: s.approvazione_note ?? '',
          });
        },
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la squadra.'),
      });
    }
  }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    const payload = this.form.getRawValue();
    const id = this.id();
    const req = id ? this.http.put(`/api/admin/squadre/${id}`, payload) : this.http.post('/api/admin/squadre', payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.router.navigateByUrl('/admin/squadre'),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }
}
