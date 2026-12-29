import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { environment } from '@env/environment';

export type SeoPageType = 'website' | 'article' | 'event' | 'profile';

export interface SeoConfig {
  title: string;
  description: string;
  path: string; // absolute path like /calendario
  type?: SeoPageType;
  image?: string; // absolute or site-relative
  robots?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly siteName = 'Torneo Baone';
  private readonly locale = 'it_IT';
  private readonly defaultImage = '/assets/img/hero.jpg'; // TODO: fornire immagine social dedicata 1200x630

  constructor(
    private readonly title: Title,
    private readonly meta: Meta,
    @Inject(DOCUMENT) private readonly doc: Document,
  ) {}

  get siteUrl(): string {
    return environment.siteUrl.replace(/\/$/, '');
  }

  get isProductionDomain(): boolean {
    // Noindex safety net: resta noindex su domini di test (es. sslip.io) anche se la build è prod.
    const host = this.doc.defaultView?.location?.hostname ?? '';
    return host === 'torneobaone.it' || host === 'www.torneobaone.it';
  }

  /** Usa in produzione reale; su test forza noindex. */
  robotsForPublicPage(): string {
    return this.isProductionDomain ? 'index, follow' : 'noindex, nofollow';
  }

  noindex(): string {
    return 'noindex, nofollow';
  }

  absoluteUrl(path: string): string {
    const clean = path.startsWith('/') ? path : '/' + path;
    return this.siteUrl + (clean === '/' ? '/' : clean);
  }

  absoluteImage(url?: string): string {
    const value = (url || this.defaultImage).trim();
    if (/^https?:\/\//i.test(value)) return value;
    return this.absoluteUrl(value.startsWith('/') ? value : '/' + value);
  }

  update(config: SeoConfig): void {
    const canonical = this.absoluteUrl(config.path);
    const image = this.absoluteImage(config.image);
    const robots = config.robots ?? this.robotsForPublicPage();
    const ogType = config.type === 'article' ? 'article' : 'website';

    this.title.setTitle(config.title);
    this.updateTag('name', 'description', config.description);
    this.updateTag('name', 'robots', robots);

    this.updateTag('property', 'og:locale', this.locale);
    this.updateTag('property', 'og:site_name', this.siteName);
    this.updateTag('property', 'og:type', ogType);
    this.updateTag('property', 'og:title', config.title);
    this.updateTag('property', 'og:description', config.description);
    this.updateTag('property', 'og:url', canonical);
    this.updateTag('property', 'og:image', image);

    this.updateTag('name', 'twitter:card', 'summary_large_image');
    this.updateTag('name', 'twitter:title', config.title);
    this.updateTag('name', 'twitter:description', config.description);
    this.updateTag('name', 'twitter:image', image);

    this.setCanonical(canonical);
    this.setJsonLd(config.jsonLd);
  }

  buildBreadcrumbJsonLd(items: BreadcrumbItem[]): Record<string, unknown> {
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        item: this.absoluteUrl(item.path),
      })),
    };
  }

  organizationJsonLd(): Record<string, unknown> {
    return {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Patronato San Lorenzo',
      url: this.siteUrl,
      sameAs: [
        'https://www.instagram.com/torneodibaone',
        'https://www.facebook.com/share/17aeXbMUpy/?mibextid=wwXIfr',
      ],
      // TODO: aggiungere logo, email e telefono ufficiali se si vogliono esporre pubblicamente in modo strutturato.
    };
  }

  webSiteJsonLd(): Record<string, unknown> {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: this.siteName,
      url: this.siteUrl,
      inLanguage: 'it-IT',
    };
  }

  sportsEventJsonLd(): Record<string, unknown> {
    return {
      '@context': 'https://schema.org',
      '@type': 'SportsEvent',
      name: 'Torneo Calcio a 5 Baone',
      description: 'Torneo di calcio a 5 organizzato dal Patronato San Lorenzo a Baone.',
      sport: 'Calcio a 5',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
      // TODO: confermare date ufficiali (inizio/fine) e orario definitivo.
      startDate: '2027-07-12',
      location: {
        '@type': 'Place',
        name: 'Campetto di Baone',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Baone',
          addressRegion: 'PD',
          addressCountry: 'IT',
        },
      },
      organizer: {
        '@type': 'Organization',
        name: 'Patronato San Lorenzo',
        url: this.siteUrl,
      },
      image: [this.absoluteImage()],
      url: this.siteUrl,
      inLanguage: 'it-IT',
      // TODO: aggiungere endDate, offers (quota iscrizione) e performer/squadre quando disponibili/confermati.
    };
  }

  private updateTag(attr: 'name' | 'property', key: string, content: string): void {
    this.meta.updateTag({ [attr]: key, content });
  }

  private setCanonical(url: string): void {
    let link = this.doc.head.querySelector('link[rel=\"canonical\"]') as HTMLLinkElement | null;
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private setJsonLd(data?: Record<string, unknown> | Array<Record<string, unknown>>): void {
    const existing = this.doc.head.querySelectorAll('script[data-seo-jsonld=\"true\"]');
    existing.forEach((n) => n.remove());
    if (!data) return;
    const items = Array.isArray(data) ? data : [data];
    for (const item of items) {
      const script = this.doc.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo-jsonld', 'true');
      script.text = JSON.stringify(item);
      this.doc.head.appendChild(script);
    }
  }
}

