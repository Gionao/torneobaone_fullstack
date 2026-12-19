import { Injectable, computed, signal } from '@angular/core';
import { Area } from '../models/area.model';
import { Capability } from '../models/capability.model';
import { Principal, SessionInfo } from '../models/principal.model';

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly state = signal<SessionInfo | null>(null);
  readonly session = this.state.asReadonly();
  readonly principal = computed(() => this.state()?.principal ?? null);
  readonly availableAreas = computed<Area[]>(() => this.state()?.availableAreas ?? []);
  readonly roles = computed<string[]>(() => this.principal()?.roles ?? []);
  readonly capabilities = computed<Capability[]>(() => this.principal()?.capabilities ?? []);
  readonly emailVerified = computed<boolean | null>(() => this.principal()?.emailVerified ?? null);
  readonly isAuthenticated = computed(() => this.principal() !== null);
  readonly isStaff = computed(() => this.principal()?.kind === 'staff');
  readonly isCaptain = computed(() => this.principal()?.kind === 'capitano');
  readonly isPlayer = computed(() => this.principal()?.kind === 'giocatore');
  readonly mustChangePassword = computed(() => this.state()?.mustChangePassword ?? false);

  setSession(session: SessionInfo): void {
    this.state.set(session);
  }

  setPrincipal(principal: Principal): void {
    this.state.set({
      principal,
      availableAreas: principal.availableAreas,
      mustChangePassword: principal.mustChangePassword,
    });
  }

  clear(): void {
    this.state.set(null);
  }
}
