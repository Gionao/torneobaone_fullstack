import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AREAS } from '@core/config/areas.config';
import { AreaRedirectService } from '@core/auth/services/area-redirect.service';
import { AuthService } from '@core/auth/services/auth.service';
import { AuthorizationService } from '@core/auth/services/authorization.service';
import { SessionStore } from '@core/auth/services/session.store';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { BadgeStatusComponent, BadgeVariant } from '@shared/ui/badge-status/badge-status.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { finalize } from 'rxjs';
import { AuthHeaderComponent } from '../../components/auth-header/auth-header.component';
import { extractAuthError } from '../../utils/auth-error.util';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface BadgeInfo {
  label: string;
  variant: BadgeVariant;
}

interface DetailRow {
  label: string;
  value: string;
}

@Component({
  selector: 'app-profilo',
  standalone: true,
  imports: [RouterLink, AlertComponent, AuthHeaderComponent, BadgeStatusComponent, ButtonComponent],
  templateUrl: './profilo.component.html',
  styleUrl: './profilo.component.scss',
})
export class ProfiloComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);
  private readonly areaRedirect = inject(AreaRedirectService);
  private readonly http = inject(HttpClient);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly authz = inject(AuthorizationService);

  readonly principal = this.session.principal;
  readonly isSuperAdmin = () => this.authz.isSuperAdmin();
  readonly roles = this.session.roles;
  readonly capabilities = this.session.capabilities;
  readonly mustChangePassword = this.session.mustChangePassword;
  readonly refreshing = signal(false);
  readonly loggingOut = signal(false);
  readonly deletingAccount = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly landingRoute = computed(() => this.areaRedirect.landingRoute(this.principal()));

  readonly kindLabel = computed(() => {
    const principal = this.principal();
    if (!principal) return '';
    if (principal.kind === 'staff') return principal.isSuperAdmin ? 'Staff · Super Admin' : 'Staff';
    if (principal.kind === 'capitano') return 'Capitano';
    return 'Giocatore';
  });

  readonly statusBadges = computed<BadgeInfo[]>(() => {
    const principal = this.principal();
    if (!principal) return [];
    const badges: BadgeInfo[] = [
      {
        label: principal.accountStatus.active ? 'Account attivo' : 'Account disattivato',
        variant: principal.accountStatus.active ? 'success' : 'warning',
      },
      {
        label: principal.accountStatus.loginEnabled ? 'Accesso abilitato' : 'Accesso disabilitato',
        variant: principal.accountStatus.loginEnabled ? 'success' : 'warning',
      },
    ];
    if (principal.emailVerified !== null) {
      badges.push({
        label: principal.emailVerified ? 'Email verificata' : 'Email da verificare',
        variant: principal.emailVerified ? 'success' : 'warning',
      });
    }
    badges.push(
      principal.mustChangePassword
        ? { label: 'Cambio password richiesto', variant: 'warning' }
        : { label: 'Password aggiornata', variant: 'success' },
    );
    return badges;
  });

  readonly identityDetails = computed<DetailRow[]>(() => {
    const principal = this.principal();
    if (!principal) return [];
    const rows: DetailRow[] = [
      { label: 'Nome visualizzato', value: principal.displayName },
      { label: 'Tipo account', value: this.kindLabel() },
    ];
    if (principal.kind === 'staff') {
      rows.push({ label: 'Username', value: principal.username });
    } else {
      rows.push({ label: 'Email', value: principal.email ?? 'Non impostata' });
    }
    if (principal.kind === 'capitano') {
      const squadra = principal.squadraId === null
        ? 'Non assegnata'
        : `Squadra #${principal.squadraId}${principal.squadraAttiva ? '' : ' (non attiva)'}`;
      rows.push({ label: 'Squadra', value: squadra });
    }
    if (principal.kind === 'giocatore') {
      rows.push({ label: 'Squadra', value: principal.squadraNome });
    }
    rows.push({
      label: 'Email verificata',
      value: principal.emailVerified === null ? 'Non prevista' : principal.emailVerified ? 'Sì' : 'Da verificare',
    });
    return rows;
  });

  readonly areas = computed(() => this.session.availableAreas().map((area) => AREAS[area]));

  readonly showAreaSelector = computed(() => {
    const principal = this.principal();
    if (!principal) return false;
    return principal.availableAreas.length > 1 || (principal.kind === 'staff' && principal.isSuperAdmin);
  });

  refreshSession(): void {
    if (this.refreshing() || this.loggingOut()) return;
    this.refreshing.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.auth.me().pipe(
      finalize(() => this.refreshing.set(false)),
    ).subscribe({
      next: () => {
        this.successMessage.set('Dati della sessione aggiornati.');
      },
      error: (err) => {
        this.errorMessage.set(extractAuthError(err, 'Impossibile aggiornare la sessione. Riprova.'));
      },
    });
  }

  logout(): void {
    if (this.loggingOut() || this.refreshing()) return;
    this.loggingOut.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.auth.logout().pipe(
      finalize(() => this.loggingOut.set(false)),
    ).subscribe({
      next: () => { void this.router.navigate(['/auth/login']); },
      error: () => { void this.router.navigate(['/auth/login']); },
    });
  }

  async requestAccountDeletion(): Promise<void> {
    if (this.deletingAccount() || this.loggingOut() || this.refreshing()) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Cancella account',
      message: 'Vuoi richiedere la cancellazione del tuo account? L’accesso verrà disattivato.',
      confirmText: 'Richiedi cancellazione',
      tone: 'danger',
    });
    if (!ok) return;
    this.deletingAccount.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.http.post('/api/auth/account-deletion-request', {}).pipe(
      finalize(() => this.deletingAccount.set(false)),
    ).subscribe({
      next: () => {
        this.auth.clearSession();
        void this.router.navigate(['/auth/login']);
      },
      error: (err) => {
        this.errorMessage.set(extractAuthError(err, 'Richiesta di cancellazione non riuscita. Riprova.'));
      },
    });
  }
}
