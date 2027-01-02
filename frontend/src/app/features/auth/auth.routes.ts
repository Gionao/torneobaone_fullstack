import { Routes } from '@angular/router';
import { guestGuard } from '@core/auth/guards/guest.guard';
import { AuthLayoutComponent } from '@layouts/auth-layout/auth-layout.component';

/**
 * Rotte auth unificate. Le schermate di accesso/registrazione/recupero usano `guestGuard`;
 * verifica e reinvio verifica restano accessibili anche a un capitano già autenticato ma non ancora verificato.
 */
export const AUTH_ROUTES: Routes = [
  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'login' },
      { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent) },
      { path: 'registrati', canActivate: [guestGuard], loadComponent: () => import('./pages/registrati-capitano/registrati-capitano.component').then(m => m.RegistratiCapitanoComponent) },
      { path: 'verifica-email', loadComponent: () => import('./pages/verifica-email/verifica-email.component').then(m => m.VerificaEmailComponent) },
      { path: 'richiedi-verifica', loadComponent: () => import('./pages/richiedi-verifica/richiedi-verifica.component').then(m => m.RichiediVerificaComponent) },
      { path: 'password-dimenticata', canActivate: [guestGuard], loadComponent: () => import('./pages/password-dimenticata/password-dimenticata.component').then(m => m.PasswordDimenticataComponent) },
      { path: 'reset-password', canActivate: [guestGuard], loadComponent: () => import('./pages/reset-password/reset-password.component').then(m => m.ResetPasswordComponent) },
      { path: 'attiva-account', canActivate: [guestGuard], loadComponent: () => import('./pages/attiva-account/attiva-account.component').then(m => m.AttivaAccountComponent) },
      { path: 'attiva-account-richiesta', canActivate: [guestGuard], loadComponent: () => import('./pages/attiva-account-richiesta/attiva-account-richiesta.component').then(m => m.AttivaAccountRichiestaComponent) },
    ],
  },
];
