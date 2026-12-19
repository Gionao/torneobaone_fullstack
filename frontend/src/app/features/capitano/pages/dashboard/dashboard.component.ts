import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { CapitanoTeam, GiocatoriApi } from '@core/api/giocatori.api';
import { AuthService } from '@core/auth/services/auth.service';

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
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly team = signal<CapitanoTeam | null>(null);
  readonly teamName = signal('');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly deleting = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.ownTeam().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: result => { this.team.set(result.squadra); this.error.set(''); },
      error: err => this.error.set(err?.error?.message ?? 'Impossibile caricare la squadra.'),
    });
  }

  createTeam(): void {
    const nome = this.teamName().trim();
    if (nome.length < 2) { this.error.set('Inserisci un nome squadra di almeno 2 caratteri.'); return; }
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.api.registerTeam(nome).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: result => {
        this.team.set({ ...result.squadra, stato_iscrizione: 'bozza', autorizzata: false, numero_giocatori_previsto: null, nome_torneo: null });
        this.teamName.set('');
        this.success.set('Richiesta inviata. Lo staff verificherà la squadra e ti avviserà quando potrai invitare i giocatori.');
      },
      error: err => this.error.set(err?.error?.message ?? 'Non è stato possibile inviare la richiesta. Riprova.'),
    });
  }

  requestAccountDeletion(): void {
    if (!confirm('Vuoi richiedere la cancellazione del tuo account? L’accesso verrà disattivato e dovrai contattare l’organizzazione per eventuale ripristino.')) return;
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
