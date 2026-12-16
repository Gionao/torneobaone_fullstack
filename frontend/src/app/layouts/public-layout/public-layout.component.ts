import { Component, OnDestroy } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { SiteHeaderComponent } from '../parts/site-header/site-header.component';
import { SiteFooterComponent } from '../parts/site-footer/site-footer.component';
import { filter, Subscription } from 'rxjs';

@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [RouterOutlet, SiteHeaderComponent, SiteFooterComponent],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
})
export class PublicLayoutComponent implements OnDestroy {
  private readonly routeSubscription: Subscription;

  constructor(router: Router) {
    this.setPageClass(router.url);
    this.routeSubscription = router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(event => this.setPageClass(event.urlAfterRedirects));
  }

  ngOnDestroy(): void { this.routeSubscription.unsubscribe(); }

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
