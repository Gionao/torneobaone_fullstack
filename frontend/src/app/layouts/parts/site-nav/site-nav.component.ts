import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Area } from '@core/auth/models/area.model';
import { Capability } from '@core/auth/models/capability.model';
import { AuthorizationService } from '@core/auth/services/authorization.service';
import { SessionStore } from '@core/auth/services/session.store';
import { AREAS, areaFromUrl } from '@core/config/areas.config';

interface NavItem {
  label: string;
  path: string;
  caps?: readonly Capability[];
  exact?: boolean;
}

const AREA_NAV: Record<Area, readonly NavItem[]> = {
  admin: [
    { label: 'Dashboard', path: '/admin', caps: ['admin.dashboard'], exact: true },
    { label: 'Squadre', path: '/admin/squadre', caps: ['torneo.teams'] },
    { label: 'Giocatori', path: '/admin/giocatori', caps: ['torneo.players'] },
    { label: 'Iscrizioni', path: '/admin/iscrizioni', caps: ['torneo.registrations'] },
    { label: 'Pagamenti', path: '/admin/pagamenti/transazioni', caps: ['torneo.payments'] },
    { label: 'Metodi', path: '/admin/pagamenti/metodi', caps: ['torneo.payment_methods'] },
    { label: 'Partite', path: '/admin/partite', caps: ['partite.manage', 'partite.limited'] },
    { label: 'Staff', path: '/admin/staff', caps: ['torneo.staff'] },
    { label: 'Staff partite', path: '/admin/staff/settore/partite', caps: ['partite.staff'] },
  ],
  pos: [
    { label: 'Operatore', path: '/pos/operatore', caps: ['pos.operator'] },
    { label: 'Bar', path: '/pos/bar', caps: ['pos.bar'] },
    { label: 'Cucina', path: '/pos/cucina', caps: ['pos.kitchen'] },
    { label: 'Menu', path: '/pos/menu', caps: ['pos.menu'] },
    { label: 'Coupon', path: '/pos/coupon', caps: ['pos.coupons'] },
    { label: 'Utenti', path: '/pos/utenti', caps: ['pos.users'] },
    { label: 'Statistiche', path: '/pos/statistiche', caps: ['pos.statistics'] },
    { label: 'Storico', path: '/pos/storico', caps: ['pos.history'] },
    { label: 'Impostazioni', path: '/pos/impostazioni', caps: ['pos.admin'] },
  ],
  archivio: [
    { label: 'Panoramica', path: '/archivio', caps: ['archivio.view'], exact: true },
    { label: 'Galleria', path: '/archivio/galleria', caps: ['archivio.view'] },
    { label: 'Upload', path: '/archivio/upload', caps: ['archivio.upload'] },
    { label: 'Edizioni', path: '/archivio/edizioni', caps: ['archivio.structure'] },
    { label: 'Giornate', path: '/archivio/giornate', caps: ['archivio.structure'] },
    { label: 'Album', path: '/archivio/album', caps: ['archivio.structure'] },
    { label: 'Cestino', path: '/archivio/cestino', caps: ['archivio.trash'] },
    { label: 'Utenti', path: '/archivio/utenti', caps: ['archivio.users'] },
    { label: 'Impostazioni', path: '/archivio/impostazioni', caps: ['archivio.settings'] },
  ],
  capitano: [
    { label: 'Dashboard', path: '/capitano/dashboard' },
    { label: 'Giocatori', path: '/capitano/giocatori' },
    { label: 'Pagamenti', path: '/capitano/pagamenti' },
  ],
  giocatore: [
    { label: 'Dashboard', path: '/giocatore/dashboard' },
  ],
};

@Component({
  selector: 'app-site-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './site-nav.component.html',
  styleUrl: './site-nav.component.scss',
})
export class SiteNavComponent {
  private readonly session = inject(SessionStore);
  private readonly authz = inject(AuthorizationService);
  private readonly router = inject(Router);

  readonly area = input<Area | null>(null);

  readonly resolvedArea = computed<Area | null>(() => {
    const explicit = this.area();
    if (explicit) return explicit;
    const fromUrl = areaFromUrl(this.router.url);
    if (fromUrl) return fromUrl;
    const available = this.session.availableAreas();
    return available.length === 1 ? available[0] : null;
  });

  readonly areaLabel = computed(() => {
    const area = this.resolvedArea();
    return area ? AREAS[area].label : 'area privata';
  });

  readonly items = computed<readonly NavItem[]>(() => {
    const area = this.resolvedArea();
    if (!area || this.session.mustChangePassword() || !this.authz.canAccessArea(area)) return [];
    return AREA_NAV[area].filter((item) => !item.caps || this.authz.hasAnyCapability(item.caps));
  });
}
