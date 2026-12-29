import { Routes } from '@angular/router';
import { PublicLayoutComponent } from '@layouts/public-layout/public-layout.component';

export const PUBLIC_ROUTES: Routes = [
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/home/home.component').then(m => m.HomeComponent),
        data: {
          seo: {
            title: 'Torneo Baone | Torneo di calcio a 5 estivo a Baone',
            description: 'Scopri il Torneo Baone di calcio a 5: calendario, classifica, squadre e foto. Segui il torneo estivo a Baone e non perderti le prossime partite.',
            path: '/',
          },
        },
      },
      {
        path: 'calendario',
        loadComponent: () => import('./pages/calendario/calendario.component').then(m => m.CalendarioComponent),
        data: {
          seo: {
            title: 'Calendario partite torneo calcio a 5 | Torneo Baone',
            description: 'Consulta il calendario del Torneo Baone: date, orari e campi di tutte le partite di calcio a 5. Scopri la prossima sfida e segui il torneo.',
            path: '/calendario',
          },
        },
      },
      {
        path: 'classifica',
        loadComponent: () => import('./pages/classifica/classifica.component').then(m => m.ClassificaComponent),
        data: {
          seo: {
            title: 'Classifica e marcatori calcio a 5 | Torneo Baone',
            description: 'Guarda la classifica aggiornata del Torneo Baone e la lista dei capocannonieri. Segui punti, gol e risultati del torneo di calcio a 5 a Baone.',
            path: '/classifica',
          },
        },
      },
      {
        path: 'squadre',
        loadComponent: () => import('./pages/squadre/squadre.component').then(m => m.SquadreComponent),
        data: {
          seo: {
            title: 'Squadre del torneo di calcio a 5 | Torneo Baone',
            description: 'Scopri tutte le squadre del Torneo Baone: apri le schede, conosci le rose e segui il percorso di ogni squadra nel torneo di calcio a 5.',
            path: '/squadre',
          },
        },
      },
      {
        path: 'squadra/:id',
        loadComponent: () => import('./pages/squadra-dettaglio/squadra-dettaglio.component').then(m => m.SquadraDettaglioComponent),
        data: {
          seo: {
            title: 'Scheda squadra torneo calcio a 5 | Torneo Baone',
            description: 'Scopri rosa, risultati e statistiche della squadra al Torneo Baone di calcio a 5. Segui il percorso della squadra nel torneo a Baone.',
            path: '/squadre',
          },
        },
      },
      {
        path: 'partita/:id',
        loadComponent: () => import('./pages/partita-dettaglio/partita-dettaglio.component').then(m => m.PartitaDettaglioComponent),
        data: {
          seo: {
            title: 'Dettaglio partita calcio a 5 | Torneo Baone',
            description: 'Leggi il tabellino della partita del Torneo Baone: risultato, marcatori ed eventi. Segui tutti i dettagli del torneo di calcio a 5 a Baone.',
            path: '/calendario',
          },
        },
      },
      {
        path: 'live',
        loadComponent: () => import('./pages/live/live.component').then(m => m.LiveComponent),
        data: {
          seo: {
            title: 'Diretta live torneo calcio a 5 Baone | Torneo Baone',
            description: 'Segui la diretta live del Torneo Baone: punteggio ed eventi delle partite di calcio a 5 in tempo reale. Resta aggiornato sul torneo a Baone.',
            path: '/live',
          },
        },
      },
      {
        path: 'foto',
        loadComponent: () => import('./pages/foto/foto.component').then(m => m.FotoComponent),
        data: {
          seo: {
            title: 'Foto e video del torneo a Baone | Torneo Baone',
            description: 'Guarda foto e video del Torneo Baone: le immagini delle edizioni del torneo di calcio a 5 a Baone, raccolte per giornata e album.',
            path: '/foto',
          },
        },
      },
      {
        path: 'iscrizione',
        children: [
          {
            path: '',
            loadComponent: () => import('./iscrizione/info/info.component').then(m => m.InfoComponent),
            data: {
              seo: {
                title: 'Iscrizioni torneo calcio a 5 a Baone | Torneo Baone',
                description: 'Iscrivi la tua squadra al Torneo Baone di calcio a 5. Scopri come funziona la registrazione, i documenti utili e contatta gli organizzatori.',
                path: '/iscrizione',
              },
            },
          },
          {
            path: 'giocatore',
            loadComponent: () => import('./iscrizione/giocatore/giocatore.component').then(m => m.GiocatoreComponent),
            data: {
              seo: {
                title: "Completa l'iscrizione giocatore | Torneo Baone",
                description: "Completa l'iscrizione come giocatore al Torneo Baone di calcio a 5. Inserisci i tuoi dati tramite il link ricevuto dal capitano della squadra.",
                path: '/iscrizione/giocatore',
                robots: 'noindex, nofollow',
              },
            },
          },
          {
            path: 'conferma-genitore',
            loadComponent: () => import('./iscrizione/conferma-genitore/conferma-genitore.component').then(m => m.ConfermaGenitoreComponent),
            data: {
              seo: {
                title: 'Conferma iscrizione genitore | Torneo Baone',
                description: "Conferma l'iscrizione del minorenne al Torneo Baone di calcio a 5. Pagina riservata ai genitori con il link di conferma ricevuto via email.",
                path: '/iscrizione/conferma-genitore',
                robots: 'noindex, nofollow',
              },
            },
          },
          {
            path: 'verifica-email',
            loadComponent: () => import('./iscrizione/verifica-email/verifica-email.component').then(m => m.VerificaEmailComponent),
            data: {
              seo: {
                title: 'Verifica email iscrizione | Torneo Baone',
                description: "Conferma il tuo indirizzo email per completare l'iscrizione al Torneo Baone di calcio a 5. Pagina di verifica riservata ai partecipanti.",
                path: '/iscrizione/verifica-email',
                robots: 'noindex, nofollow',
              },
            },
          },
        ],
      },
      {
        path: 'stato-ordine',
        loadComponent: () => import('./stato-ordine/stato-ordine/stato-ordine.component').then(m => m.StatoOrdineComponent),
        data: {
          seo: {
            title: 'Controlla lo stato del tuo ordine | Torneo Baone',
            description: "Controlla lo stato del tuo ordine al punto ristoro del Torneo Baone. Inserisci l'ID ordine e verifica subito se è in preparazione o pronto.",
            path: '/stato-ordine',
          },
        },
      },
      {
        path: 'menu',
        loadComponent: () => import('./pages/menu/menu.component').then(m => m.MenuComponent),
        data: {
          seo: {
            title: 'Menù del punto ristoro a Baone | Torneo Baone',
            description: 'Scopri il menù del punto ristoro del Torneo Baone: panini, bevande e prezzi disponibili durante il torneo di calcio a 5 a Baone.',
            path: '/menu',
          },
        },
      },
      {
        path: 'termini',
        loadComponent: () => import('./pages/termini/termini.component').then(m => m.TerminiComponent),
        data: {
          seo: {
            title: 'Termini di servizio del sito | Torneo Baone',
            description: 'Leggi i termini di servizio del sito Torneo Baone: regole per account, iscrizioni e utilizzo dei servizi online del torneo di calcio a 5.',
            path: '/termini',
          },
        },
      },
      {
        path: 'chi-siamo',
        loadComponent: () => import('./pages/chi-siamo/chi-siamo.component').then(m => m.ChiSiamoComponent),
        data: {
          seo: {
            title: 'Chi siamo: il torneo di calcio a 5 | Torneo Baone',
            description: 'Scopri cos\'è il Torneo Baone: torneo di calcio a 5 a Baone organizzato dal Patronato San Lorenzo. Chi può partecipare, dove si gioca e come iscriversi.',
            path: '/chi-siamo',
          },
        },
      },
    ],
  },
];
