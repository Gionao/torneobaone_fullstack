import { Routes } from '@angular/router';
import { PrivateShellComponent } from '@layouts/private-shell/private-shell.component';
import { capabilityGuard } from '@core/auth/guards/capability.guard';

export const POS_ROUTES: Routes = [
  {
    path: '',
    component: PrivateShellComponent,
    data: { shell: 'pos' },
    children: [
      // redirect per ruolo: admin/operatore -> operatore, bar -> bar, cucina -> cucina
      { path: '', pathMatch: 'full', loadComponent: () => import('./pages/pos-entry/pos-entry.component').then(m => m.PosEntryComponent) },
      { path: 'operatore', canActivate: [capabilityGuard], data: { cap: 'pos.operator' }, loadComponent: () => import('./pages/operatore/operatore.component').then(m => m.OperatoreComponent) },
      { path: 'cucina', canActivate: [capabilityGuard], data: { cap: 'pos.kitchen' }, loadComponent: () => import('./pages/cucina/cucina.component').then(m => m.CucinaComponent) },
      { path: 'bar', canActivate: [capabilityGuard], data: { cap: 'pos.bar' }, loadComponent: () => import('./pages/bar/bar.component').then(m => m.BarComponent) },
      { path: 'menu', canActivate: [capabilityGuard], data: { cap: 'pos.menu' }, loadComponent: () => import('./admin/menu-management/menu-management.component').then(m => m.MenuManagementComponent) },
      { path: 'coupon', canActivate: [capabilityGuard], data: { cap: 'pos.coupons' }, loadComponent: () => import('./admin/coupons/coupons.component').then(m => m.CouponsComponent) },
      { path: 'utenti', canActivate: [capabilityGuard], data: { cap: 'pos.users' }, loadComponent: () => import('./admin/pos-users/pos-users.component').then(m => m.PosUsersComponent) },
      { path: 'statistiche', canActivate: [capabilityGuard], data: { cap: 'pos.statistics' }, loadComponent: () => import('./admin/statistics/statistics.component').then(m => m.StatisticsComponent) },
      { path: 'storico', canActivate: [capabilityGuard], data: { cap: 'pos.history' }, loadComponent: () => import('./admin/orders-history/orders-history.component').then(m => m.OrdersHistoryComponent) },
      { path: 'impostazioni', canActivate: [capabilityGuard], data: { cap: 'pos.admin' }, loadComponent: () => import('./admin/settings/settings.component').then(m => m.SettingsComponent) },
    ],
  },
];
