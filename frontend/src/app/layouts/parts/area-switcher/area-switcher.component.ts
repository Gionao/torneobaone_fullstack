import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Area } from '@core/auth/models/area.model';
import { AuthorizationService } from '@core/auth/services/authorization.service';
import { SessionStore } from '@core/auth/services/session.store';
import { AREAS, AREA_ORDER, AreaMeta, areaFromUrl } from '@core/config/areas.config';

interface AreaOption extends AreaMeta {
  current: boolean;
}

const TORNEO_ROLE_LABELS: Record<string, string> = {
  amministratore: 'Amministratore torneo',
  segreteria: 'Segreteria',
};

const PARTITE_ROLE_LABELS: Record<string, string> = {
  gestore: 'Gestore partite',
  telecronista: 'Telecronista',
};

const POS_ROLE_LABELS: Record<string, string> = {
  amministratore: 'Amministratore POS',
  operatore: 'Operatore POS',
  bar: 'Bar',
  cucina: 'Cucina',
};

const ARCHIVIO_ROLE_LABELS: Record<string, string> = {
  amministratore: 'Amministratore archivio',
  editor: 'Editor archivio',
  uploader: 'Uploader archivio',
};

@Component({
  selector: 'app-area-switcher',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './area-switcher.component.html',
  styleUrl: './area-switcher.component.scss',
})
export class AreaSwitcherComponent {
  private readonly session = inject(SessionStore);
  private readonly authz = inject(AuthorizationService);
  private readonly router = inject(Router);

  readonly area = input<Area | null>(null);
  readonly principal = this.session.principal;

  readonly resolvedArea = computed<Area | null>(() => {
    const explicit = this.area();
    if (explicit) return explicit;
    const fromUrl = areaFromUrl(this.router.url);
    if (fromUrl) return fromUrl;
    const available = this.session.availableAreas();
    return available.length === 1 ? available[0] : null;
  });

  readonly areas = computed<AreaOption[]>(() =>
    AREA_ORDER
      .filter((area) => this.authz.canAccessArea(area))
      .map((area) => ({ ...AREAS[area], current: area === this.resolvedArea() })),
  );

  readonly canSwitch = computed(() => !this.session.mustChangePassword() && this.areas().length > 1);
  readonly currentArea = computed<AreaMeta | null>(() => {
    const area = this.resolvedArea();
    return area ? AREAS[area] : null;
  });

  readonly currentRoles = computed<string[]>(() => {
    const principal = this.principal();
    if (!principal) return [];
    if (principal.kind === 'capitano') return ['Capitano'];
    if (principal.kind === 'giocatore') return ['Giocatore'];

    const area = this.resolvedArea();
    const labels: string[] = [];
    const add = (label: string | undefined): void => {
      if (label && !labels.includes(label)) labels.push(label);
    };

    if (principal.isSuperAdmin) add('Super Admin');
    if (area === 'admin') {
      add(TORNEO_ROLE_LABELS[principal.assignments.torneo?.role ?? '']);
      add(PARTITE_ROLE_LABELS[principal.assignments.partite?.role ?? '']);
    } else if (area === 'pos') {
      add(POS_ROLE_LABELS[principal.assignments.pos?.role ?? '']);
    } else if (area === 'archivio') {
      add(ARCHIVIO_ROLE_LABELS[principal.assignments.archivio?.role ?? '']);
    }

    if (labels.length === 0) {
      for (const role of principal.roles) add(role);
    }
    return labels;
  });

  readonly roleLabel = computed(() => this.currentRoles().join(' · '));
}
