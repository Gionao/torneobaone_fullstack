import { Routes } from '@angular/router';
import { areaGuard } from '@core/auth/guards/area.guard';
import { authGuard } from '@core/auth/guards/auth.guard';
import { captainVerifiedGuard } from '@core/auth/guards/captain-verified.guard';
import { passwordChangeGuard } from '@core/auth/guards/password-change.guard';

export const routes: Routes = [
  // ───────── PUBBLICO ─────────
  {
    path: '',
    loadChildren: () => import('./features/public/public.routes').then(m => m.PUBLIC_ROUTES),
  },

  // ───────── AUTH UNIFICATA (staff + capitani) ─────────
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES),
  },
  {
    // schermate che richiedono sessione già attiva (selettore area, profilo, cambio password)
    path: 'account',
    canActivate: [authGuard],
    loadChildren: () => import('./features/auth/account.routes').then(m => m.ACCOUNT_ROUTES),
  },

  // ───────── AREE PRIVATE (lazy, ognuna col suo guard) ─────────
  {
    path: 'capitano',
    canActivate: [authGuard, passwordChangeGuard, areaGuard, captainVerifiedGuard],
    data: { area: 'capitano' },
    loadChildren: () => import('./features/capitano/capitano.routes').then(m => m.CAPITANO_ROUTES),
  },
  {
    path: 'giocatore',
    canActivate: [authGuard, passwordChangeGuard, areaGuard],
    data: { area: 'giocatore' },
    loadChildren: () => import('./features/giocatore/giocatore.routes').then(m => m.GIOCATORE_ROUTES),
  },
  {
    path: 'admin',
    canActivate: [authGuard, passwordChangeGuard, areaGuard],
    data: { area: 'admin' },
    loadChildren: () => import('./features/admin/admin.routes').then(m => m.ADMIN_ROUTES),
  },
  {
    path: 'pos',
    canActivate: [authGuard, passwordChangeGuard, areaGuard],
    data: { area: 'pos' },
    loadChildren: () => import('./features/pos/pos.routes').then(m => m.POS_ROUTES),
  },
  {
    path: 'archivio',
    canActivate: [authGuard, passwordChangeGuard, areaGuard],
    data: { area: 'archivio' },
    loadChildren: () => import('./features/archivio/archivio.routes').then(m => m.ARCHIVIO_ROUTES),
  },

  { path: '403', loadComponent: () => import('./features/auth/pages/forbidden/forbidden.component').then(m => m.ForbiddenComponent) },
  { path: '**', loadComponent: () => import('./features/public/pages/not-found/not-found.component').then(m => m.NotFoundComponent) },
];
