import { Routes } from '@angular/router';
import { PrivateShellComponent } from '@layouts/private-shell/private-shell.component';

export const GIOCATORE_ROUTES: Routes = [
  {
    path: '',
    component: PrivateShellComponent,
    data: { shell: 'giocatore' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard/dashboard.component').then(m => m.PlayerDashboardComponent) },
    ],
  },
];
