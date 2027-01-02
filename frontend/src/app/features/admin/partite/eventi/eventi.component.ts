import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuthorizationService } from '@core/auth/services/authorization.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Partita {
  id: number; id_squadra_casa: number; id_squadra_osp: number;
  casa_nome: string; ospite_nome: string; fase_nome: string; gol_casa: number | null; gol_osp: number | null;
  casa_stato_approvazione?: string | null; osp_stato_approvazione?: string | null;
}
interface Evento {
  id: number; id_partita?: number; tipo: string; minuto: number | null; nome_libero: string | null; note: string | null;
  id_squadra: number; squadra_nome: string; giocatore_nome?: string | null; giocatore_cognome?: string | null; id_giocatore?: number | null;
}
interface Giocatore { id: number; nome: string; cognome: string; id_squadra: number | null; ruolo?: string; is_portiere?: boolean; }

@Component({
  selector: 'app-eventi',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink],
  templateUrl: './eventi.component.html',
  styleUrl: './eventi.component.scss',
})
export class EventiComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly authz = inject(AuthorizationService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly partita = signal<Partita | null>(null);
  readonly eventi = signal<Evento[]>([]);
  readonly giocatori = signal<Giocatore[]>([]);
  readonly daCorreggere = signal<Evento[]>([]);
  readonly search = signal('');
  readonly fixDraft = signal<Record<number, number | null>>({});
  readonly canEditEventi = this.authz.hasAnyCapability(['partite.manage', 'partite.eventi']);
  readonly canEditRisultato = this.authz.hasAnyCapability(['partite.manage', 'partite.risultato']);

  readonly form = this.fb.group({
    tipo: ['gol', Validators.required],
    id_squadra: [0, Validators.required],
    id_giocatore: [null as number | null, Validators.required],
    minuto: [null as number | null],
    note: [''],
  });

  readonly tipi = [
    { value: 'gol', label: 'Gol' },
    { value: 'gol_autorete', label: 'Autogol' },
    { value: 'ammonizione', label: 'Ammonizione' },
    { value: 'espulsione', label: 'Espulsione' },
    { value: 'doppia_ammonizione', label: 'Doppia ammonizione' },
    { value: 'mvp', label: 'MVP' },
  ];

  readonly squadrePartita = computed(() => {
    const p = this.partita();
    if (!p) return [] as { id: number; nome: string; stato_approvazione?: string | null }[];
    return [
      { id: p.id_squadra_casa, nome: p.casa_nome, stato_approvazione: p.casa_stato_approvazione },
      { id: p.id_squadra_osp, nome: p.ospite_nome, stato_approvazione: p.osp_stato_approvazione },
    ];
  });

  readonly giocatoriFiltrati = computed(() => {
    const squadraId = Number(this.form.controls.id_squadra.value);
    const q = this.search().trim().toLowerCase();
    if (!squadraId) return [];
    return this.giocatori()
      .filter(g => g.id_squadra === squadraId)
      .filter(g => !q || `${g.cognome} ${g.nome}`.toLowerCase().includes(q))
      .sort((a, b) => (Number(!!b.is_portiere) - Number(!!a.is_portiere)) || a.cognome.localeCompare(b.cognome) || a.nome.localeCompare(b.nome));
  });

  readonly giocatoriPartita = computed(() => {
    const p = this.partita();
    if (!p) return [] as Giocatore[];
    const ids = new Set([p.id_squadra_casa, p.id_squadra_osp]);
    return this.giocatori().filter(g => g.id_squadra != null && ids.has(g.id_squadra));
  });

  readonly daCorreggerePartita = computed(() => {
    const p = this.partita();
    if (!p) return [] as Evento[];
    return this.daCorreggere().filter(e => e.id_partita === p.id);
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) { this.error.set('ID partita non valido.'); this.loading.set(false); return; }
    this.load(id);
    this.loadDaCorreggere();
    this.http.get<{ giocatori: Giocatore[] }>('/api/admin/giocatori').subscribe({ next: r => this.giocatori.set(r.giocatori ?? []) });
    this.form.controls.id_squadra.valueChanges.subscribe(() => { this.form.controls.id_giocatore.setValue(null); this.search.set(''); });
  }

  load(id: number): void {
    this.loading.set(true);
    this.http.get<{ partita: Partita; eventi: Evento[] }>(`/api/admin/partite/${id}`).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => {
        this.partita.set(r.partita);
        this.eventi.set(r.eventi ?? []);
        if (!this.form.controls.id_squadra.value) this.form.controls.id_squadra.setValue(r.partita.id_squadra_casa);
        this.loadDaCorreggere();
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la partita.'),
    });
  }

  loadDaCorreggere(): void {
    this.http.get<{ eventi: Evento[] }>('/api/admin/partite/eventi-da-correggere').subscribe({
      next: (r) => this.daCorreggere.set(r.eventi ?? []),
      error: () => { /* non bloccante */ },
    });
  }

  labelTipo(tipo: string): string { return this.tipi.find(t => t.value === tipo)?.label ?? tipo; }

  giocatoreLabel(ev: Evento): string {
    const nome = [ev.giocatore_nome, ev.giocatore_cognome].filter(Boolean).join(' ').trim();
    return nome || ev.nome_libero || '⚠ da correggere';
  }

  isDaCorreggere(ev: Evento): boolean {
    if (!ev.id_giocatore) return true;
    const p = this.partita();
    if (!p) return false;
    // se il giocatore è caricato e non appartiene alle due squadre, segnalalo
    const g = this.giocatori().find(x => x.id === ev.id_giocatore);
    if (g && g.id_squadra != null) return ![p.id_squadra_casa, p.id_squadra_osp].includes(g.id_squadra);
    return false;
  }

  add(): void {
    const p = this.partita();
    if (!p || this.form.invalid) { this.form.markAllAsTouched(); this.error.set('Seleziona squadra e giocatore.'); return; }
    this.saving.set(true); this.error.set('');
    const v = this.form.getRawValue();
    const payload: any = {
      tipo: v.tipo,
      id_squadra: Number(v.id_squadra),
      id_giocatore: Number(v.id_giocatore),
      minuto: v.minuto === null || v.minuto === ('' as any) ? null : Number(v.minuto),
      note: v.note || null,
    };
    this.http.post(`/api/admin/partite/${p.id}/eventi`, payload).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.form.patchValue({ id_giocatore: null, minuto: null, note: '' }); this.search.set(''); this.load(p.id); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }

  setFixDraft(eventoId: number, value: string): void {
    this.fixDraft.set({ ...this.fixDraft(), [eventoId]: value ? Number(value) : null });
  }

  fixEvent(ev: Evento): void {
    const p = this.partita();
    if (!p) return;
    const idGiocatore = this.fixDraft()[ev.id];
    if (!idGiocatore) { this.error.set('Seleziona un giocatore per correggere l\'evento.'); return; }
    this.saving.set(true); this.error.set('');
    this.http.put(`/api/admin/partite/${ev.id_partita ?? p.id}/eventi/${ev.id}`, { id_giocatore: idGiocatore, tipo: ev.tipo, minuto: ev.minuto, note: ev.note })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => { this.load(p.id); },
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Correzione non riuscita.'),
      });
  }

  async remove(ev: Evento): Promise<void> {
    const p = this.partita();
    if (!p) return;
    const ok = await this.confirmDialog.confirm({ title: 'Rimuovi evento', message: 'Rimuovere questo evento?', confirmText: 'Rimuovi', tone: 'danger' });
    if (!ok) return;
    this.http.delete(`/api/admin/partite/${p.id}/eventi/${ev.id}`).subscribe({
      next: () => this.load(p.id),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Rimozione non riuscita.'),
    });
  }

  teamPlayable(stato: string | null | undefined): boolean { return stato === 'approvata'; }
  teamStatusLabel(stato: string | null | undefined): string {
    return ({ in_attesa: 'In attesa', approvata: 'Approvata', respinta: 'Respinta', sospesa: 'Sospesa', non_conforme: 'Non conforme', esclusa: 'Esclusa' } as Record<string, string>)[stato ?? ''] ?? (stato || 'Sconosciuto');
  }
  selectedTeamWarn(): { nome: string; stato: string }[] {
    const p = this.partita();
    if (!p) return [];
    const out: { nome: string; stato: string }[] = [];
    if (!this.teamPlayable(p.casa_stato_approvazione)) out.push({ nome: p.casa_nome, stato: this.teamStatusLabel(p.casa_stato_approvazione) });
    if (!this.teamPlayable(p.osp_stato_approvazione)) out.push({ nome: p.ospite_nome, stato: this.teamStatusLabel(p.osp_stato_approvazione) });
    return out;
  }
}
