import { Routes } from '@angular/router';
import { PrivateShellComponent } from '@layouts/private-shell/private-shell.component';
import { capabilityGuard } from '@core/auth/guards/capability.guard';

export const ARCHIVIO_ROUTES: Routes = [
  {
    path: '',
    component: PrivateShellComponent,
    data: { shell: 'archivio' },
    children: [
      { path: '', pathMatch: 'full', canActivate: [capabilityGuard], data: { cap: 'archivio.view' }, loadComponent: () => import('./pages/panoramica/panoramica.component').then(m => m.PanoramicaComponent) },
      { path: 'galleria', canActivate: [capabilityGuard], data: { cap: 'archivio.view' }, loadComponent: () => import('./pages/galleria/galleria.component').then(m => m.GalleriaComponent) },
      { path: 'file/:id', canActivate: [capabilityGuard], data: { cap: 'archivio.view' }, loadComponent: () => import('./pages/file-dettaglio/file-dettaglio.component').then(m => m.FileDettaglioComponent) },
      { path: 'upload', canActivate: [capabilityGuard], data: { cap: 'archivio.upload' }, loadComponent: () => import('./upload/upload/upload.component').then(m => m.UploadComponent) },
      { path: 'edizioni', canActivate: [capabilityGuard], data: { cap: 'archivio.structure' }, children: [
        { path: '', loadComponent: () => import('./struttura/edizioni/edizioni-list/edizioni-list.component').then(m => m.EdizioniListComponent) },
        { path: 'nuova', loadComponent: () => import('./struttura/edizioni/edizione-form/edizione-form.component').then(m => m.EdizioneFormComponent) },
        { path: ':id/modifica', loadComponent: () => import('./struttura/edizioni/edizione-form/edizione-form.component').then(m => m.EdizioneFormComponent) },
      ]},
      { path: 'giornate', canActivate: [capabilityGuard], data: { cap: 'archivio.structure' }, children: [
        { path: '', loadComponent: () => import('./struttura/giornate/giornate-list/giornate-list.component').then(m => m.GiornateListComponent) },
        { path: 'nuova', loadComponent: () => import('./struttura/giornate/giornata-form/giornata-form.component').then(m => m.GiornataFormComponent) },
        { path: ':id/modifica', loadComponent: () => import('./struttura/giornate/giornata-form/giornata-form.component').then(m => m.GiornataFormComponent) },
      ]},
      { path: 'album', canActivate: [capabilityGuard], data: { cap: 'archivio.structure' }, children: [
        { path: '', loadComponent: () => import('./struttura/album/album-list/album-list.component').then(m => m.AlbumListComponent) },
        { path: 'nuovo', loadComponent: () => import('./struttura/album/album-form/album-form.component').then(m => m.AlbumFormComponent) },
        { path: ':id/modifica', loadComponent: () => import('./struttura/album/album-form/album-form.component').then(m => m.AlbumFormComponent) },
      ]},
      { path: 'cestino', canActivate: [capabilityGuard], data: { cap: 'archivio.trash' }, loadComponent: () => import('./pages/cestino/cestino.component').then(m => m.CestinoComponent) },
      { path: 'utenti', canActivate: [capabilityGuard], data: { cap: 'archivio.users' }, loadComponent: () => import('./pages/utenti/utenti.component').then(m => m.UtentiComponent) },
      { path: 'impostazioni', canActivate: [capabilityGuard], data: { cap: 'archivio.settings' }, loadComponent: () => import('./pages/impostazioni/impostazioni.component').then(m => m.ImpostazioniComponent) },
    ],
  },
];
