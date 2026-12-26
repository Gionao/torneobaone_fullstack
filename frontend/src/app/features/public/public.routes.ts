import { Routes } from '@angular/router';
import { PublicLayoutComponent } from '@layouts/public-layout/public-layout.component';

export const PUBLIC_ROUTES: Routes = [
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./pages/home/home.component').then(m => m.HomeComponent) },
      { path: 'calendario', loadComponent: () => import('./pages/calendario/calendario.component').then(m => m.CalendarioComponent) },
      { path: 'classifica', loadComponent: () => import('./pages/classifica/classifica.component').then(m => m.ClassificaComponent) },
      { path: 'squadre', loadComponent: () => import('./pages/squadre/squadre.component').then(m => m.SquadreComponent) },
      { path: 'squadra/:id', loadComponent: () => import('./pages/squadra-dettaglio/squadra-dettaglio.component').then(m => m.SquadraDettaglioComponent) },
      { path: 'partita/:id', loadComponent: () => import('./pages/partita-dettaglio/partita-dettaglio.component').then(m => m.PartitaDettaglioComponent) },
      { path: 'live', loadComponent: () => import('./pages/live/live.component').then(m => m.LiveComponent) },
      { path: 'foto', loadComponent: () => import('./pages/foto/foto.component').then(m => m.FotoComponent) },
      {
        path: 'iscrizione',
        children: [
          { path: '', loadComponent: () => import('./iscrizione/info/info.component').then(m => m.InfoComponent) },
          { path: 'giocatore', loadComponent: () => import('./iscrizione/giocatore/giocatore.component').then(m => m.GiocatoreComponent) },
          { path: 'conferma-genitore', loadComponent: () => import('./iscrizione/conferma-genitore/conferma-genitore.component').then(m => m.ConfermaGenitoreComponent) },
          { path: 'verifica-email', loadComponent: () => import('./iscrizione/verifica-email/verifica-email.component').then(m => m.VerificaEmailComponent) },
        ],
      },
      { path: 'stato-ordine', loadComponent: () => import('./stato-ordine/stato-ordine/stato-ordine.component').then(m => m.StatoOrdineComponent) },
      { path: 'menu', loadComponent: () => import('./pages/menu/menu.component').then(m => m.MenuComponent) },
      { path: 'termini', loadComponent: () => import('./pages/termini/termini.component').then(m => m.TerminiComponent) },
    ],
  },
];
