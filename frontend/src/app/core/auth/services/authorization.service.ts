import { Injectable } from '@angular/core';
// hasCapability(cap), canAccessArea(area), isSuperAdmin(), roleIn(sector).
// Il Super Admin è un flag globale (override), non un ruolo di settore.
@Injectable({ providedIn: 'root' })
export class AuthorizationService {}
