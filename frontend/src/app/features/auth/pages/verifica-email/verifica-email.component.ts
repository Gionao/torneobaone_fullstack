import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AreaRedirectService } from '@core/auth/services/area-redirect.service';
import { AuthService } from '@core/auth/services/auth.service';
import { SessionStore } from '@core/auth/services/session.store';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { SpinnerComponent } from '@shared/ui/spinner/spinner.component';
import { AuthHeaderComponent } from '../../components/auth-header/auth-header.component';
import { extractAuthError } from '../../utils/auth-error.util';

type VerificationStatus = 'verifying' | 'success' | 'missing' | 'error';

@Component({
  selector: 'app-verifica-email',
  standalone: true,
  imports: [RouterLink, AlertComponent, AuthHeaderComponent, SpinnerComponent],
  templateUrl: './verifica-email.component.html',
  styleUrl: './verifica-email.component.scss',
})
export class VerificaEmailComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(SessionStore);
  private readonly areaRedirect = inject(AreaRedirectService);

  readonly status = signal<VerificationStatus>('verifying');
  readonly errorMessage = signal<string | null>(null);
  readonly authenticated = computed(() => this.session.isAuthenticated());
  readonly landingRoute = computed(() => this.areaRedirect.landingRoute(this.session.principal()));

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token')?.trim();
    if (!token) {
      this.status.set('missing');
      return;
    }

    this.status.set('verifying');
    this.auth.verifyEmail(token).subscribe({
      next: () => {
        this.status.set('success');
        this.refreshSessionIfAuthenticated();
      },
      error: (err) => {
        this.errorMessage.set(extractAuthError(err, 'Link non valido o scaduto. Richiedi un nuovo invio.'));
        this.status.set('error');
      },
    });
  }

  private refreshSessionIfAuthenticated(): void {
    if (!this.session.isAuthenticated()) return;
    // Aggiorna il principal (email verificata) senza bloccare il messaggio di successo.
    this.auth.me().subscribe({ error: () => undefined });
  }
}
