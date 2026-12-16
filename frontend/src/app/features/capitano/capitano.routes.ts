import { Routes } from '@angular/router';
import { PrivateShellComponent } from '@layouts/private-shell/private-shell.component';

export const CAPITANO_ROUTES: Routes = [
  {
    path: '',
    component: PrivateShellComponent,
    data: { shell: 'capitano' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'giocatori', loadComponent: () => import('./pages/giocatori/giocatori.component').then(m => m.GiocatoriComponent) },
      { path: 'pagamenti', loadComponent: () => import('./pages/pagamenti/pagamenti.component').then(m => m.PagamentiComponent) },
    ],
  },
];
