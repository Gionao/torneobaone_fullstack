import { Component, inject } from '@angular/core';
import { SessionStore } from '@core/auth/services/session.store';
import { computed } from '@angular/core';

@Component({
  selector: 'app-player-dashboard',
  standalone: true,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class PlayerDashboardComponent {
  readonly session = inject(SessionStore);
  readonly playerTeamName = computed(() => {
    const principal = this.session.principal();
    return principal?.kind === 'giocatore' ? principal.squadraNome : 'Squadra non disponibile';
  });
}
