import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

interface SquadraOpt { id: number; nome: string; }

@Component({
  selector: 'app-giocatore-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './giocatore-form.component.html',
  styleUrl: './giocatore-form.component.scss',
})
export class GiocatoreFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly id = signal<number | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly squadre = signal<SquadraOpt[]>([]);

  readonly form = this.fb.nonNullable.group({
    nome: ['', [Validators.required]],
    cognome: ['', [Validators.required]],
    email: [''],
    telefono: [''],
    data_nascita: [''],
    ruolo: ['Giocatore'],
    is_portiere: [false],
    numero_maglia: ['' as string | number],
    id_squadra: [0, [Validators.required]],
    stato_iscrizione: ['invitato'],
  });

  ngOnInit(): void {
    this.http.get<{ squadre: SquadraOpt[] }>('/api/admin/squadre').subscribe({ next: (r) => this.squadre.set(r.squadre ?? []) });
    this.form.controls.ruolo.valueChanges.subscribe((ruolo) => this.syncPortiere(ruolo));
    const raw = this.route.snapshot.paramMap.get('id');
    const id = raw ? Number(raw) : null;
    if (id && Number.isSafeInteger(id) && id > 0) {
      this.id.set(id);
      this.loading.set(true);
      this.http.get<{ giocatore: any }>(`/api/admin/giocatori/${id}`).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => {
          const g = r.giocatore;
          this.form.patchValue({
            nome: g.nome ?? '', cognome: g.cognome ?? '', email: g.email ?? '', telefono: g.telefono ?? '',
            data_nascita: g.data_nascita ? String(g.data_nascita).slice(0, 10) : '',
            ruolo: g.ruolo ?? 'Giocatore', is_portiere: !!g.is_portiere, numero_maglia: g.numero_maglia ?? '',
            id_squadra: g.id_squadra ?? 0, stato_iscrizione: g.stato_iscrizione ?? 'invitato',
          });
          this.syncPortiere(g.ruolo ?? 'Giocatore');
        },
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare il giocatore.'),
      });
    } else {
      this.syncPortiere(this.form.controls.ruolo.value);
    }
  }

  private syncPortiere(ruolo: string): void {
    const ctrl = this.form.controls.is_portiere;
    if (ruolo === 'Portiere') {
      ctrl.setValue(true, { emitEvent: false });
      ctrl.disable({ emitEvent: false });
    } else if (ruolo === 'Giocatore') {
      ctrl.setValue(false, { emitEvent: false });
      ctrl.disable({ emitEvent: false });
    } else {
      ctrl.enable({ emitEvent: false });
    }
  }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    const v = this.form.getRawValue();
    const ruolo = String(v.ruolo ?? 'Giocatore');
    const is_portiere = ruolo === 'Portiere' ? true : ruolo === 'Capitano' ? !!v.is_portiere : false;
    const payload = { ...v, ruolo, is_portiere, id_squadra: Number(v.id_squadra), numero_maglia: v.numero_maglia === '' ? null : Number(v.numero_maglia) };
    const id = this.id();
    const req = id ? this.http.put(`/api/admin/giocatori/${id}`, payload) : this.http.post('/api/admin/giocatori', payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.router.navigateByUrl('/admin/giocatori'),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }
}
