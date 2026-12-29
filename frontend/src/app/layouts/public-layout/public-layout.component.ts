import { Component, OnDestroy } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { SiteHeaderComponent } from '../parts/site-header/site-header.component';
import { SiteFooterComponent } from '../parts/site-footer/site-footer.component';
import { filter, Subscription } from 'rxjs';
import { SeoService } from '@core/seo/seo.service';

@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [RouterOutlet, SiteHeaderComponent, SiteFooterComponent],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
})
export class PublicLayoutComponent implements OnDestroy {
  private readonly routeSubscription: Subscription;

  constructor(private readonly router: Router, private readonly route: ActivatedRoute, private readonly seo: SeoService) {
    this.setPageClass(router.url);
    this.applySeo();
    this.routeSubscription = router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.setPageClass(event.urlAfterRedirects);
        this.applySeo();
      });
  }

  ngOnDestroy(): void { this.routeSubscription.unsubscribe(); }

  private applySeo(): void {
    let current: ActivatedRoute | null = this.route;
    let seoData: any = null;
    while (current) {
      const data = current.snapshot?.data;
      if (data?.['seo']) seoData = data['seo'];
      current = current.firstChild ?? null;
    }
    if (!seoData) return;
    const actualPath = this.actualPath(this.router.url);
    const path = this.hasRouteParams(this.route) ? actualPath : (seoData.path || actualPath);
    this.seo.update({
      title: seoData.title,
      description: seoData.description,
      path,
      robots: seoData.robots,
      type: seoData.type,
      image: seoData.image,
      jsonLd: this.jsonLdForPath(path),
    });
  }

  private jsonLdForPath(path: string): Record<string, unknown> | Array<Record<string, unknown>> | undefined {
    if (path === '/') {
      return [this.seo.organizationJsonLd(), this.seo.webSiteJsonLd(), this.seo.sportsEventJsonLd(), this.homeFaqJsonLd()];
    }
    const breadcrumbs = this.breadcrumbsForPath(path);
    return breadcrumbs ? this.seo.buildBreadcrumbJsonLd(breadcrumbs) : undefined;
  }

  private homeFaqJsonLd(): Record<string, unknown> {
    return {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: 'it-IT',
      mainEntity: [
        { '@type': 'Question', name: "Cos'è il Torneo Baone?", acceptedAnswer: { '@type': 'Answer', text: 'Il Torneo Baone è un torneo di calcio a 5 estivo organizzato dal Patronato San Lorenzo a Baone (Padova), con squadre, partite, classifica e punto ristoro.' } },
        { '@type': 'Question', name: 'Dove si gioca il Torneo Baone?', acceptedAnswer: { '@type': 'Answer', text: 'Le partite si giocano al Campetto di Baone. Date e orari sono disponibili nel calendario sul sito.' } },
        { '@type': 'Question', name: 'Come ci si iscrive al Torneo Baone?', acceptedAnswer: { '@type': 'Answer', text: 'Il capitano registra la squadra dalla pagina Iscrizione del sito, invita i giocatori e completa moduli e pagamento secondo le istruzioni indicate.' } },
        { '@type': 'Question', name: 'Chi può partecipare al torneo?', acceptedAnswer: { '@type': 'Answer', text: 'Possono partecipare giocatori dai 16 anni in su. Per i minorenni è richiesta la conferma di un genitore o tutore.' } },
        { '@type': 'Question', name: 'Quanto costa iscrivere una squadra?', acceptedAnswer: { '@type': 'Answer', text: 'La quota indicata sul sito è di 180 euro a squadra. Per conferma definitiva fare riferimento agli organizzatori e alla pagina Iscrizione.' } },
        { '@type': 'Question', name: 'Dove trovo calendario e risultati?', acceptedAnswer: { '@type': 'Answer', text: 'Il calendario delle partite è nella pagina Calendario, la classifica nella pagina Classifica e i tabellini nel dettaglio di ogni partita.' } },
      ],
    };
  }

  private breadcrumbsForPath(path: string): { name: string; path: string }[] | null {
    const home = { name: 'Home', path: '/' };
    const map: Record<string, { name: string; path: string }[]> = {
      '/calendario': [home, { name: 'Calendario', path: '/calendario' }],
      '/classifica': [home, { name: 'Classifica', path: '/classifica' }],
      '/squadre': [home, { name: 'Squadre', path: '/squadre' }],
      '/live': [home, { name: 'Diretta live', path: '/live' }],
      '/foto': [home, { name: 'Foto', path: '/foto' }],
      '/menu': [home, { name: 'Menù', path: '/menu' }],
      '/termini': [home, { name: 'Termini di servizio', path: '/termini' }],
      '/chi-siamo': [home, { name: 'Chi siamo', path: '/chi-siamo' }],
      '/iscrizione': [home, { name: 'Iscrizione', path: '/iscrizione' }],
      '/iscrizione/giocatore': [home, { name: 'Iscrizione', path: '/iscrizione' }, { name: 'Iscrizione giocatore', path: '/iscrizione/giocatore' }],
      '/iscrizione/conferma-genitore': [home, { name: 'Iscrizione', path: '/iscrizione' }, { name: 'Conferma genitore', path: '/iscrizione/conferma-genitore' }],
      '/iscrizione/verifica-email': [home, { name: 'Iscrizione', path: '/iscrizione' }, { name: 'Verifica email', path: '/iscrizione/verifica-email' }],
      '/stato-ordine': [home, { name: 'Stato ordine', path: '/stato-ordine' }],
    };
    return map[path] ?? null;
  }

  private hasRouteParams(route: ActivatedRoute): boolean {
    let current: ActivatedRoute | null = route;
    while (current) {
      if (Object.keys(current.snapshot?.params ?? {}).length > 0) return true;
      current = current.firstChild ?? null;
    }
    return false;
  }

  private actualPath(url: string): string {
    const path = (url || '/').split(/[?#]/, 1)[0] || '/';
    return path.startsWith('/') ? path : `/${path}`;
  }

  private setPageClass(url: string): void {
    const path = url.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/';
    const classes: Record<string, string> = {
      '/': 'public-site public-home',
      '/calendario': 'public-site public-calendar',
      '/classifica': 'public-site public-standings',
      '/squadre': 'public-site public-team-directory',
      '/iscrizione': 'registration-info-page',
    };
    document.body.className = classes[path] ?? (path.startsWith('/squadra/') ? 'public-site public-team-profile' : 'public-site');
  }
}
