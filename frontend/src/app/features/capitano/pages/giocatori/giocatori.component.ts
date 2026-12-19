import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CapitanoGiocatore, CapitanoTeam, GiocatoriApi } from '@core/api/giocatori.api';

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

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly team = signal<CapitanoTeam | null>(null);
  readonly giocatori = signal<CapitanoGiocatore[]>([]);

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
      next: ({ giocatori }) => this.giocatori.set(giocatori ?? []),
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

  revoke(player: CapitanoGiocatore): void {
    const team = this.team();
    if (!team || this.saving()) return;
    if (!confirm(`Rimuovere ${player.nome} ${player.cognome} dalla rosa?`)) return;
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.api.revoke(player.id).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.success.set('Giocatore rimosso dalla rosa.'); this.loadPlayers(team.id); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile rimuovere il giocatore.'),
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
