import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuthHeaderComponent } from '../../components/auth-header/auth-header.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';

interface Edizione {
  id: number; nome: string; anno: number | null; stagione: string | null; descrizione: string | null;
  data_inizio: string | null; data_fine: string | null; attivo: boolean;
  max_squadre: number | null; scadenza_iscrizioni: string | null;
  squadre_count?: number; giocatori_count?: number;
}
interface Squadra { id: number; nome: string; stato_approvazione?: string | null; attiva?: boolean; giocatori_count?: number; id_torneo?: number | null; torneo_nome?: string | null; }
interface Giocatore { id: number; nome: string; cognome: string; id_squadra: number | null; squadra_nome?: string | null; ruolo?: string | null; id_torneo?: number | null; }

@Component({
  selector: 'app-edizioni-torneo',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, AuthHeaderComponent, AlertComponent],
  templateUrl: './edizioni-torneo.component.html',
  styleUrl: './edizioni-torneo.component.scss',
})
export class EdizioniTorneoComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);

  readonly edizioni = signal<Edizione[]>([]);
  readonly selected = signal<Edizione | null>(null);
  readonly squadre = signal<Squadra[]>([]);
  readonly giocatori = signal<Giocatore[]>([]);
  readonly squadreDisponibili = signal<Squadra[]>([]);
  readonly giocatoriDisponibili = signal<Giocatore[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  readonly form = this.fb.group({
    nome: ['', Validators.required],
    anno: [new Date().getFullYear() as number | null],
    stagione: [''],
    descrizione: [''],
    data_inizio: [''],
    data_fine: [''],
    attivo: [true],
    max_squadre: [null as number | null],
    scadenza_iscrizioni: [''],
  });

  ngOnInit(): void { this.loadList(); }

  loadList(): void {
    this.loading.set(true);
    this.http.get<{ edizioni: Edizione[] }>('/api/admin/edizioni').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.edizioni.set(r.edizioni ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare le edizioni.'),
    });
  }

  private toLocalInput(value: string | null | undefined): string {
    if (!value) return '';
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return String(value).slice(0, 16);
    const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  select(ed: Edizione): void {
    this.selected.set(ed);
    this.success.set(''); this.error.set('');
    this.form.patchValue({
      nome: ed.nome, anno: ed.anno, stagione: ed.stagione ?? '', descrizione: ed.descrizione ?? '',
      data_inizio: (ed.data_inizio ?? '').slice(0, 10), data_fine: (ed.data_fine ?? '').slice(0, 10),
      attivo: ed.attivo, max_squadre: ed.max_squadre ?? null,
      scadenza_iscrizioni: this.toLocalInput(ed.scadenza_iscrizioni),
    });
    this.loadDetail(ed.id);
  }

  newEdition(): void {
    this.selected.set(null);
    this.squadre.set([]); this.giocatori.set([]); this.squadreDisponibili.set([]); this.giocatoriDisponibili.set([]);
    this.form.reset({ nome: '', anno: new Date().getFullYear(), stagione: '', descrizione: '', data_inizio: '', data_fine: '', attivo: true, max_squadre: null, scadenza_iscrizioni: '' });
    this.success.set(''); this.error.set('');
  }

  loadDetail(id: number): void {
    this.http.get<any>(`/api/admin/edizioni/${id}`).subscribe({
      next: (r) => {
        this.selected.set(r.edizione);
        this.squadre.set(r.squadre ?? []);
        this.giocatori.set(r.giocatori ?? []);
        this.squadreDisponibili.set(r.squadreDisponibili ?? []);
        this.giocatoriDisponibili.set(r.giocatoriDisponibili ?? []);
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare il dettaglio.'),
    });
  }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set(''); this.success.set('');
    const v = this.form.getRawValue();
    const payload = {
      nome: v.nome,
      anno: v.anno === null || v.anno === ('' as any) ? null : Number(v.anno),
      stagione: v.stagione || null,
      descrizione: v.descrizione || null,
      data_inizio: v.data_inizio || null,
      data_fine: v.data_fine || null,
      attivo: !!v.attivo,
      max_squadre: v.max_squadre === null || v.max_squadre === ('' as any) ? null : Number(v.max_squadre),
      scadenza_iscrizioni: v.scadenza_iscrizioni ? new Date(v.scadenza_iscrizioni).toISOString() : null,
    };
    const sel = this.selected();
    const req = sel ? this.http.put<any>(`/api/admin/edizioni/${sel.id}`, payload) : this.http.post<any>('/api/admin/edizioni', payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (r) => {
        this.success.set(sel ? 'Edizione aggiornata.' : 'Edizione creata.');
        this.loadList();
        const ed = r.edizione as Edizione;
        if (ed?.id) this.select(ed);
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }

  linkSquadra(sq: Squadra): void {
    const sel = this.selected(); if (!sel) return;
    this.http.post(`/api/admin/edizioni/${sel.id}/squadre/${sq.id}`, {}).subscribe({
      next: () => { this.success.set(`Squadra "${sq.nome}" collegata.`); this.loadDetail(sel.id); this.loadList(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Collegamento non riuscito.'),
    });
  }
  unlinkSquadra(sq: Squadra): void {
    const sel = this.selected(); if (!sel) return;
    this.http.delete(`/api/admin/edizioni/${sel.id}/squadre/${sq.id}`).subscribe({
      next: () => { this.success.set(`Squadra "${sq.nome}" scollegata.`); this.loadDetail(sel.id); this.loadList(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Operazione non riuscita.'),
    });
  }
  linkGiocatore(g: Giocatore): void {
    const sel = this.selected(); if (!sel) return;
    this.http.post(`/api/admin/edizioni/${sel.id}/giocatori/${g.id}`, {}).subscribe({
      next: () => { this.success.set(`Giocatore "${g.cognome} ${g.nome}" collegato.`); this.loadDetail(sel.id); this.loadList(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Collegamento non riuscito.'),
    });
  }
  unlinkGiocatore(g: Giocatore): void {
    const sel = this.selected(); if (!sel) return;
    this.http.delete(`/api/admin/edizioni/${sel.id}/giocatori/${g.id}`).subscribe({
      next: () => { this.success.set(`Giocatore "${g.cognome} ${g.nome}" scollegato.`); this.loadDetail(sel.id); this.loadList(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Operazione non riuscita.'),
    });
  }
}
