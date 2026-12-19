import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AREAS } from '@core/config/areas.config';
import { Area } from '@core/auth/models/area.model';
import { AuthorizationService } from '@core/auth/services/authorization.service';
import { SessionStore } from '@core/auth/services/session.store';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { AuthHeaderComponent } from '../../components/auth-header/auth-header.component';

const AREA_ORDER: readonly Area[] = ['admin', 'pos', 'archivio', 'capitano', 'giocatore'];

@Component({
  selector: 'app-selettore-area',
  standalone: true,
  imports: [RouterLink, AlertComponent, AuthHeaderComponent],
  templateUrl: './selettore-area.component.html',
  styleUrl: './selettore-area.component.scss',
})
export class SelettoreAreaComponent {
  private readonly session = inject(SessionStore);
  private readonly authz = inject(AuthorizationService);

  readonly principal = this.session.principal;
  readonly areas = computed(() => AREA_ORDER.filter((area) => this.authz.canAccessArea(area)).map((area) => AREAS[area]));
}
