import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { CapitanoTeam, GiocatoriApi } from '@core/api/giocatori.api';
import { AuthService } from '@core/auth/services/auth.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(GiocatoriApi);
  private readonly http = inject(HttpClient);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly team = signal<CapitanoTeam | null>(null);
  readonly teamName = signal('');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly deleting = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly payment = signal<{ totale_pagato: number; quota_residua: number; quota: number; percent: number; stato: string } | null>(null);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.ownTeam().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: result => {
        this.team.set(result.squadra);
        this.error.set('');
        if (result.squadra?.autorizzata) this.loadPayment();
        else this.payment.set(null);
      },
      error: err => this.error.set(err?.error?.message ?? 'Impossibile caricare la squadra.'),
    });
  }

  loadPayment(): void {
    this.http.get<any>('/api/capitano/pagamenti').subscribe({
      next: (r) => {
        const quota = Number(r?.squadra?.quota_iscrizione ?? 0);
        const pagato = Number(r?.totale_pagato ?? 0);
        const percent = quota > 0 ? Math.min(100, Math.round((pagato / quota) * 100)) : 0;
        this.payment.set({
          totale_pagato: pagato,
          quota_residua: Number(r?.quota_residua ?? Math.max(0, quota - pagato)),
          quota,
          percent,
          stato: String(r?.squadra?.stato_pagamento ?? 'non_pagato'),
        });
      },
      error: () => this.payment.set(null),
    });
  }

  createTeam(): void {
    const nome = this.teamName().trim();
    if (nome.length < 2) { this.error.set('Inserisci un nome squadra di almeno 2 caratteri.'); return; }
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.api.registerTeam(nome).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: result => {
        this.team.set({ ...result.squadra, stato_iscrizione: 'bozza', autorizzata: false, numero_giocatori_previsto: null, nome_torneo: null });
        this.payment.set(null);
        this.teamName.set('');
        this.success.set('Richiesta inviata. Lo staff verificherà la squadra e ti avviserà quando potrai invitare i giocatori.');
      },
      error: err => this.error.set(err?.error?.message ?? 'Non è stato possibile inviare la richiesta. Riprova.'),
    });
  }

  paymentLabel(): string {
    const p = this.payment();
    if (!p) return 'Disponibile dopo l’approvazione';
    if (p.percent >= 100) return 'Pagamento completato';
    if (p.totale_pagato > 0) return `Pagato ${p.percent}% (€ ${p.totale_pagato.toFixed(2)} / € ${p.quota.toFixed(2)})`;
    return `Da pagare (€ ${p.quota.toFixed(2)})`;
  }

  async requestAccountDeletion(): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Cancella account',
      message: 'Vuoi richiedere la cancellazione del tuo account? L’accesso verrà disattivato e dovrai contattare l’organizzazione per eventuale ripristino.',
      confirmText: 'Richiedi cancellazione',
      tone: 'danger',
    });
    if (!ok) return;
    this.deleting.set(true); this.error.set(''); this.success.set('');
    this.http.post('/api/auth/account-deletion-request', {}).pipe(finalize(() => this.deleting.set(false))).subscribe({
      next: () => {
        this.auth.clearSession();
        void this.router.navigateByUrl('/auth/login');
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Richiesta di cancellazione non riuscita.'),
    });
  }

  approvalLabel(status: string): string {
    return ({ in_attesa: 'In attesa di approvazione', approvata: 'Approvata', respinta: 'Richiesta respinta', sospesa: 'Sospesa' } as Record<string, string>)[status] ?? status;
  }
}
