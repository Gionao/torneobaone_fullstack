import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
  id: number; tipo: string; minuto: number | null; nome_libero: string | null; note: string | null;
  id_squadra: number; squadra_nome: string; giocatore_nome?: string | null; giocatore_cognome?: string | null; id_giocatore?: number | null;
}
interface Giocatore { id: number; nome: string; cognome: string; id_squadra: number | null; }

@Component({
  selector: 'app-eventi',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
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
  readonly canEditEventi = this.authz.hasAnyCapability(['partite.manage', 'partite.eventi']);
  readonly canEditRisultato = this.authz.hasAnyCapability(['partite.manage', 'partite.risultato']);

  readonly form = this.fb.group({
    tipo: ['gol', Validators.required],
    id_squadra: [0, Validators.required],
    id_giocatore: [null as number | null],
    nome_libero: [''],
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
    if (!squadraId) return [];
    return this.giocatori().filter(g => g.id_squadra === squadraId);
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) { this.error.set('ID partita non valido.'); this.loading.set(false); return; }
    this.load(id);
    this.http.get<{ giocatori: Giocatore[] }>('/api/admin/giocatori').subscribe({ next: r => this.giocatori.set(r.giocatori ?? []) });
    this.form.controls.id_squadra.valueChanges.subscribe(() => this.form.controls.id_giocatore.setValue(null));
  }

  load(id: number): void {
    this.loading.set(true);
    this.http.get<{ partita: Partita; eventi: Evento[] }>(`/api/admin/partite/${id}`).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => {
        this.partita.set(r.partita);
        this.eventi.set(r.eventi ?? []);
        if (!this.form.controls.id_squadra.value) this.form.controls.id_squadra.setValue(r.partita.id_squadra_casa);
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la partita.'),
    });
  }

  labelTipo(tipo: string): string { return this.tipi.find(t => t.value === tipo)?.label ?? tipo; }

  giocatoreLabel(ev: Evento): string {
    const nome = [ev.giocatore_nome, ev.giocatore_cognome].filter(Boolean).join(' ').trim();
    return nome || ev.nome_libero || '—';
  }

  add(): void {
    const p = this.partita();
    if (!p || this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    const v = this.form.getRawValue();
    const payload: any = {
      tipo: v.tipo,
      id_squadra: Number(v.id_squadra),
      id_giocatore: v.id_giocatore ? Number(v.id_giocatore) : null,
      nome_libero: v.nome_libero || null,
      minuto: v.minuto === null || v.minuto === ('' as any) ? null : Number(v.minuto),
      note: v.note || null,
    };
    this.http.post(`/api/admin/partite/${p.id}/eventi`, payload).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.form.patchValue({ id_giocatore: null, nome_libero: '', minuto: null, note: '' }); this.load(p.id); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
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
