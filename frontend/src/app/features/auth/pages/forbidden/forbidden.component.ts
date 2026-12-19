import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AreaRedirectService } from '@core/auth/services/area-redirect.service';
import { SessionStore } from '@core/auth/services/session.store';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { AuthHeaderComponent } from '../../components/auth-header/auth-header.component';

@Component({
  selector: 'app-forbidden',
  standalone: true,
  imports: [RouterLink, AlertComponent, AuthHeaderComponent],
  templateUrl: './forbidden.component.html',
  styleUrl: './forbidden.component.scss',
})
export class ForbiddenComponent {
  private readonly session = inject(SessionStore);
  private readonly areaRedirect = inject(AreaRedirectService);

  readonly authenticated = computed(() => this.session.isAuthenticated());
  readonly landingRoute = computed(() => this.areaRedirect.landingRoute(this.session.principal()));
}
