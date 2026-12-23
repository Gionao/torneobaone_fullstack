import { Routes } from '@angular/router';
import { passwordChangeGuard } from '@core/auth/guards/password-change.guard';
import { superAdminGuard } from '@core/auth/guards/super-admin.guard';
import { AuthLayoutComponent } from '@layouts/auth-layout/auth-layout.component';

/** Rotte per utenti autenticati, comuni a tutte le aree. */
export const ACCOUNT_ROUTES: Routes = [
  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      { path: 'aree', canActivate: [passwordChangeGuard], loadComponent: () => import('./account/selettore-area/selettore-area.component').then(m => m.SelettoreAreaComponent) },
      { path: 'profilo', canActivate: [passwordChangeGuard], loadComponent: () => import('./account/profilo/profilo.component').then(m => m.ProfiloComponent) },
      { path: 'edizioni-torneo', canActivate: [passwordChangeGuard, superAdminGuard], loadComponent: () => import('./account/edizioni-torneo/edizioni-torneo.component').then(m => m.EdizioniTorneoComponent) },
      { path: 'cambia-password', loadComponent: () => import('./account/cambia-password/cambia-password.component').then(m => m.CambiaPasswordComponent) },
    ],
  },
];
