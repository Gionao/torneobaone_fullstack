import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CapitanoGiocatore, CapitanoTeam, GiocatoriApi } from '@core/api/giocatori.api';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-giocatori',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './giocatori.component.html',
  styleUrl: './giocatori.component.scss',
})
export class GiocatoriComponent implements OnInit {
  private readonly api = inject(GiocatoriApi);
  private readonly fb = inject(FormBuilder);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly team = signal<CapitanoTeam | null>(null);
  readonly giocatori = signal<CapitanoGiocatore[]>([]);
  readonly draftNumbers = signal<Record<number, string>>({});

  readonly form = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.maxLength(100)]],
    cognome: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(190)]],
  });

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.ownTeam().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: ({ squadra }) => {
        this.team.set(squadra);
        if (squadra?.autorizzata) this.loadPlayers(squadra.id);
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la squadra.'),
    });
  }

  loadPlayers(teamId: number): void {
    this.loading.set(true);
    this.api.list(teamId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: ({ giocatori }) => {
        const list = giocatori ?? [];
        this.giocatori.set(list);
        const drafts: Record<number, string> = {};
        for (const g of list) drafts[g.id] = g.numero_maglia === null || g.numero_maglia === undefined ? '' : String(g.numero_maglia);
        this.draftNumbers.set(drafts);
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare i giocatori.'),
    });
  }

  invite(): void {
    const team = this.team();
    if (!team || !team.autorizzata || this.saving()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.api.invite(team.id, { nome: value.nome.trim(), cognome: value.cognome.trim(), email: value.email.trim().toLowerCase() })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          this.success.set(res.message || 'Invito inviato al giocatore.');
          this.form.reset({ nome: '', cognome: '', email: '' });
          this.loadPlayers(team.id);
        },
        error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile inviare l’invito.'),
      });
  }

  setDraftNumber(id: number, value: string): void {
    this.draftNumbers.set({ ...this.draftNumbers(), [id]: value });
  }

  saveNumber(player: CapitanoGiocatore): void {
    const team = this.team();
    if (!team || this.saving()) return;
    const raw = (this.draftNumbers()[player.id] ?? '').trim();
    const numero = raw === '' ? null : Number(raw);
    if (numero !== null && (!Number.isInteger(numero) || numero < 0 || numero > 99)) {
      this.error.set('Numero maglia non valido (0-99).');
      return;
    }
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.api.updateNumeroMaglia(player.id, numero).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.success.set(`Numero maglia aggiornato per ${player.nome} ${player.cognome}.`); this.loadPlayers(team.id); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile salvare il numero maglia.'),
    });
  }

  togglePortiere(player: CapitanoGiocatore, value: boolean): void {
    const team = this.team();
    if (!team || this.saving()) return;
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.api.updateIsPortiere(player.id, value).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.success.set(`Ruolo portiere aggiornato per ${player.nome} ${player.cognome}.`); this.loadPlayers(team.id); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile aggiornare il ruolo portiere.'),
    });
  }

  async revoke(player: CapitanoGiocatore): Promise<void> {
    const team = this.team();
    if (!team || this.saving()) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Rimuovi giocatore',
      message: `Rimuovere ${player.nome} ${player.cognome} dalla rosa?`,
      confirmText: 'Rimuovi',
      tone: 'danger',
    });
    if (!ok) return;
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.api.revoke(player.id).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.success.set('Giocatore rimosso dalla rosa.'); this.loadPlayers(team.id); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile rimuovere il giocatore.'),
    });
  }

  sendActivation(player: CapitanoGiocatore): void {
    const team = this.team();
    if (!team || this.saving()) return;
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.api.sendActivation(player.id).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (res) => this.success.set(res.message || 'Link di attivazione inviato.'),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile inviare il link di attivazione.'),
    });
  }

  statusLabel(status: string): string {
    return ({
      invitato: 'Invito inviato',
      email_da_verificare: 'Email da verificare',
      in_attesa_genitore: 'In attesa genitore',
      completo: 'Iscrizione completa',
      non_registrato: 'Da completare',
      annullato: 'Annullato',
    } as Record<string, string>)[status] ?? status;
  }
}
