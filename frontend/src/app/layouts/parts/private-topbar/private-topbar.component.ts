import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Area } from '@core/auth/models/area.model';
import { AreaRedirectService } from '@core/auth/services/area-redirect.service';
import { AuthService } from '@core/auth/services/auth.service';
import { AuthorizationService } from '@core/auth/services/authorization.service';
import { SessionStore } from '@core/auth/services/session.store';
import { AREAS, areaFromUrl } from '@core/config/areas.config';
import { BadgeStatusComponent, BadgeVariant } from '@shared/ui/badge-status/badge-status.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { AreaSwitcherComponent } from '../area-switcher/area-switcher.component';

interface BadgeInfo {
  label: string;
  variant: BadgeVariant;
}

@Component({
  selector: 'app-private-topbar',
  standalone: true,
  imports: [RouterLink, AreaSwitcherComponent, BadgeStatusComponent, ButtonComponent],
  templateUrl: './private-topbar.component.html',
  styleUrl: './private-topbar.component.scss',
})
export class PrivateTopbarComponent {
  private readonly session = inject(SessionStore);
  private readonly auth = inject(AuthService);
  private readonly authz = inject(AuthorizationService);
  private readonly areaRedirect = inject(AreaRedirectService);
  private readonly router = inject(Router);

  readonly area = input<Area | null>(null);
  readonly principal = this.session.principal;
  readonly mustChangePassword = this.session.mustChangePassword;
  readonly loggingOut = signal(false);

  readonly resolvedArea = computed<Area | null>(() => {
    const explicit = this.area();
    if (explicit) return explicit;
    const fromUrl = areaFromUrl(this.router.url);
    if (fromUrl) return fromUrl;
    const available = this.session.availableAreas();
    return available.length === 1 ? available[0] : null;
  });

  readonly areaLabel = computed(() => {
    const area = this.resolvedArea();
    return area ? AREAS[area].label : 'Area privata';
  });

  readonly landingRoute = computed(() => this.areaRedirect.landingRoute(this.principal()));

  readonly accountKindLabel = computed(() => {
    const principal = this.principal();
    if (!principal) return 'Sessione non disponibile';
    if (principal.kind === 'staff') return principal.isSuperAdmin ? 'Staff · Super Admin' : 'Staff';
    if (principal.kind === 'capitano') return 'Capitano';
    return 'Giocatore';
  });

  readonly showAreaSelector = computed(() => {
    const principal = this.principal();
    if (!principal || this.mustChangePassword()) return false;
    return principal.availableAreas.length > 1 || (principal.kind === 'staff' && principal.isSuperAdmin);
  });

  readonly statusBadges = computed<BadgeInfo[]>(() => {
    const principal = this.principal();
    if (!principal) {
      return [{ label: 'Sessione non attiva', variant: 'warning' }];
    }

    const badges: BadgeInfo[] = [{ label: 'Sessione attiva', variant: 'success' }];
    if (principal.mustChangePassword) {
      badges.push({ label: 'Cambio password richiesto', variant: 'warning' });
    }
    if (principal.emailVerified !== null) {
      badges.push({
        label: principal.emailVerified ? 'Email verificata' : 'Email da verificare',
        variant: principal.emailVerified ? 'success' : 'warning',
      });
    }
    return badges;
  });

  logout(): void {
    if (this.loggingOut()) return;
    this.loggingOut.set(true);
    this.auth.logout().pipe(
      finalize(() => this.loggingOut.set(false)),
    ).subscribe({
      next: () => { void this.router.navigate(['/auth/login']); },
      error: () => { void this.router.navigate(['/auth/login']); },
    });
  }
}
