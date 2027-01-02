import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { PrivateShellComponent } from '@layouts/private-shell/private-shell.component';
import { capabilityGuard } from '@core/auth/guards/capability.guard';
import { AuthorizationService } from '@core/auth/services/authorization.service';

const adminHomeGuard: CanActivateFn = () => {
  const authz = inject(AuthorizationService);
  const router = inject(Router);
  if (authz.hasCapability('admin.dashboard')) return true;
  if (authz.hasAnyCapability(['partite.manage', 'partite.limited'])) return router.createUrlTree(['/admin/partite']);
  if (authz.hasCapability('torneo.teams')) return router.createUrlTree(['/admin/squadre']);
  return router.createUrlTree(['/403']);
};

/**
 * Area amministrazione = settori `torneo` + `partite`.
 * Il telecronista usa le stesse rotte /admin/partite con azioni ridotte:
 * puo' inserire eventi/risultato (e voti, B07) con capability dedicate, senza creare/modificare/eliminare partite.
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: PrivateShellComponent,
    data: { shell: 'admin' },
    children: [
      { path: '', pathMatch: 'full', canActivate: [adminHomeGuard],
        loadComponent: () => import('./dashboard/dashboard/dashboard.component').then(m => m.DashboardComponent) },

      { path: 'squadre', canActivate: [capabilityGuard], data: { cap: 'torneo.teams' }, children: [
        { path: '', loadComponent: () => import('./squadre/squadre-list/squadre-list.component').then(m => m.SquadreListComponent) },
        { path: 'nuova', loadComponent: () => import('./squadre/squadra-form/squadra-form.component').then(m => m.SquadraFormComponent) },
        { path: ':id', loadComponent: () => import('./squadre/squadra-dettaglio/squadra-dettaglio.component').then(m => m.SquadraDettaglioComponent) },
        { path: ':id/modifica', loadComponent: () => import('./squadre/squadra-form/squadra-form.component').then(m => m.SquadraFormComponent) },
        { path: ':id/conformita', loadComponent: () => import('./squadre/squadra-conformita/squadra-conformita.component').then(m => m.SquadraConformitaComponent) },
      ]},

      { path: 'giocatori', canActivate: [capabilityGuard], data: { cap: 'torneo.players' }, children: [
        { path: '', loadComponent: () => import('./giocatori/giocatori-list/giocatori-list.component').then(m => m.GiocatoriListComponent) },
        { path: 'nuovo', loadComponent: () => import('./giocatori/giocatore-form/giocatore-form.component').then(m => m.GiocatoreFormComponent) },
        { path: ':id/modifica', loadComponent: () => import('./giocatori/giocatore-form/giocatore-form.component').then(m => m.GiocatoreFormComponent) },
      ]},

      { path: 'iscrizioni', canActivate: [capabilityGuard], data: { cap: 'torneo.registrations' },
        loadComponent: () => import('./iscrizioni/iscrizioni-list/iscrizioni-list.component').then(m => m.IscrizioniListComponent) },

      { path: 'pagamenti', children: [
        { path: '', pathMatch: 'full', redirectTo: 'transazioni' },
        { path: 'transazioni', canActivate: [capabilityGuard], data: { cap: 'torneo.payments' },
          loadComponent: () => import('./pagamenti/transazioni/transazioni.component').then(m => m.TransazioniComponent) },
        { path: 'nuovo', canActivate: [capabilityGuard], data: { cap: 'torneo.payments' },
          loadComponent: () => import('./pagamenti/pagamento-form/pagamento-form.component').then(m => m.PagamentoFormComponent) },
        { path: ':id/modifica', canActivate: [capabilityGuard], data: { cap: 'torneo.payments' },
          loadComponent: () => import('./pagamenti/pagamento-form/pagamento-form.component').then(m => m.PagamentoFormComponent) },
        { path: 'metodi', canActivate: [capabilityGuard], data: { cap: 'torneo.payment_methods' },
          loadComponent: () => import('./pagamenti/metodi-pagamento/metodi-pagamento.component').then(m => m.MetodiPagamentoComponent) },
      ]},

      { path: 'partite', canActivate: [capabilityGuard], data: { cap: ['partite.manage', 'partite.limited'] }, children: [
        { path: '', loadComponent: () => import('./partite/partite-list/partite-list.component').then(m => m.PartiteListComponent) },
        { path: 'nuova', canActivate: [capabilityGuard], data: { cap: 'partite.manage' },
          loadComponent: () => import('./partite/partita-form/partita-form.component').then(m => m.PartitaFormComponent) },
        { path: ':id/modifica', canActivate: [capabilityGuard], data: { cap: 'partite.manage' },
          loadComponent: () => import('./partite/partita-form/partita-form.component').then(m => m.PartitaFormComponent) },
        { path: ':id/risultato', canActivate: [capabilityGuard], data: { cap: ['partite.manage', 'partite.risultato'] },
          loadComponent: () => import('./partite/risultato/risultato.component').then(m => m.RisultatoComponent) },
        { path: ':id/eventi', canActivate: [capabilityGuard], data: { cap: ['partite.manage', 'partite.eventi'] },
          loadComponent: () => import('./partite/eventi/eventi.component').then(m => m.EventiComponent) },
      ]},

      { path: 'staff', children: [
        { path: '', canActivate: [capabilityGuard], data: { cap: 'torneo.staff' },
          loadComponent: () => import('./staff-users/staff-users-list/staff-users-list.component').then(m => m.StaffUsersListComponent) },
        { path: 'settore/:sector', canActivate: [capabilityGuard], data: { cap: ['torneo.staff', 'partite.staff'] },
          loadComponent: () => import('./staff-users/sector-users/sector-users.component').then(m => m.SectorUsersComponent) },
      ]},
    ],
  },
];
