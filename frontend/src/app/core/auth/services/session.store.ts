import { Injectable, computed, signal } from '@angular/core';
import { Area } from '../models/area.model';
import { Principal, SessionInfo } from '../models/principal.model';

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly state = signal<SessionInfo | null>(null);
  readonly principal = computed(() => this.state()?.principal ?? null);
  readonly availableAreas = computed<Area[]>(() => this.state()?.availableAreas ?? []);
  readonly isAuthenticated = computed(() => this.principal() !== null);
  readonly isStaff = computed(() => this.principal()?.kind === 'staff');
  readonly isCaptain = computed(() => this.principal()?.kind === 'capitano');
  readonly isPlayer = computed(() => this.principal()?.kind === 'giocatore');
  readonly mustChangePassword = computed(() => this.state()?.mustChangePassword ?? false);

  setSession(session: SessionInfo): void { this.state.set(session); }
  setPrincipal(principal: Principal): void {
    this.state.update(current => ({
      principal,
      availableAreas: current?.availableAreas ?? [],
      mustChangePassword: principal.mustChangePassword,
    }));
  }
  clear(): void { this.state.set(null); }
}
