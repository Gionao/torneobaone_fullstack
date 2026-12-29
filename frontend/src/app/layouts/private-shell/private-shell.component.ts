import { Component, OnDestroy, computed, effect, inject, input } from '@angular/core';
import { ActivatedRoute, Router, RouterLink, RouterOutlet } from '@angular/router';
import { Area } from '@core/auth/models/area.model';
import { SessionStore } from '@core/auth/services/session.store';
import { AREAS, areaFromUrl, isArea } from '@core/config/areas.config';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { PrivateTopbarComponent } from '../parts/private-topbar/private-topbar.component';
import { SiteNavComponent } from '../parts/site-nav/site-nav.component';

const AREA_BODY_CLASS: Record<Area, string> = {
  admin: 'admin-body',
  pos: 'pos-body',
  archivio: 'archivio-body',
  capitano: 'captain-portal',
  giocatore: 'player-portal',
};

@Component({
  selector: 'app-private-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, AlertComponent, PrivateTopbarComponent, SiteNavComponent],
  templateUrl: './private-shell.component.html',
  styleUrl: './private-shell.component.scss',
})
export class PrivateShellComponent implements OnDestroy {
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private appliedBodyClasses: string[] = [];

  /** Collegato da route.data.shell tramite withComponentInputBinding (oppure letto dallo snapshot). */
  readonly shell = input<Area | null>(null);
  readonly mustChangePassword = this.session.mustChangePassword;

  readonly area = computed<Area | null>(() => {
    const fromInput = this.shell();
    if (isArea(fromInput)) return fromInput;
    const fromRoute = this.route.snapshot?.data?.['shell'];
    if (isArea(fromRoute)) return fromRoute;
    return areaFromUrl(this.router.url);
  });

  readonly areaLabel = computed(() => {
    const area = this.area();
    return area ? AREAS[area].label : 'Area privata';
  });

  constructor() {
    effect(() => {
      this.syncBodyClasses(this.area());
    });

    effect(() => {
      if (this.session.mustChangePassword() && !this.router.url.startsWith('/account/cambia-password')) {
        void this.router.navigate(['/account/cambia-password']);
      }
    });
  }

  ngOnDestroy(): void {
    this.clearBodyClasses();
  }

  private syncBodyClasses(area: Area | null): void {
    if (typeof document === 'undefined') return;
    const next = ['tb-ui', ...(area ? [AREA_BODY_CLASS[area]] : [])];
    if (next.join(' ') === this.appliedBodyClasses.join(' ')) return;
    document.body.className = next.join(' ');
    this.appliedBodyClasses = next;
  }

  private clearBodyClasses(): void {
    if (typeof document === 'undefined' || this.appliedBodyClasses.length === 0) return;
    document.body.classList.remove(...this.appliedBodyClasses);
    this.appliedBodyClasses = [];
  }
}
