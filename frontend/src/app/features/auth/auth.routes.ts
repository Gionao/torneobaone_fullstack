import { Routes } from '@angular/router';
import { AuthLayoutComponent } from '@layouts/auth-layout/auth-layout.component';

/** Rotte per utenti NON autenticati. Un solo login per staff e capitani: il backend riconosce il tipo di identità. */
export const AUTH_ROUTES: Routes = [
  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'login' },
      { path: 'login', loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent) },
      { path: 'registrati', loadComponent: () => import('./pages/registrati-capitano/registrati-capitano.component').then(m => m.RegistratiCapitanoComponent) },
      { path: 'verifica-email', loadComponent: () => import('./pages/verifica-email/verifica-email.component').then(m => m.VerificaEmailComponent) },
      { path: 'richiedi-verifica', loadComponent: () => import('./pages/richiedi-verifica/richiedi-verifica.component').then(m => m.RichiediVerificaComponent) },
      { path: 'password-dimenticata', loadComponent: () => import('./pages/password-dimenticata/password-dimenticata.component').then(m => m.PasswordDimenticataComponent) },
      { path: 'reset-password', loadComponent: () => import('./pages/reset-password/reset-password.component').then(m => m.ResetPasswordComponent) },
    ],
  },
];
