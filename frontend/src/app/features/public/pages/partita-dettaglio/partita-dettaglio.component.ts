import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PartiteApi, PartitaDettaglioResponse } from '@core/api/partite.api';
import { SeoService } from '@core/seo/seo.service';

@Component({
  selector: 'app-partita-dettaglio',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './partita-dettaglio.component.html',
  styleUrl: './partita-dettaglio.component.scss',
})
export class PartitaDettaglioComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(PartiteApi);
  private readonly seo = inject(SeoService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly data = signal<PartitaDettaglioResponse | null>(null);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      this.error.set('Partita non trovata.');
      this.loading.set(false);
      this.applySeo(id);
      return;
    }
    this.api.getDetail(id).subscribe({
      next: (res) => { this.data.set(res); this.loading.set(false); this.applySeo(id); },
      error: (err) => { this.error.set(err?.status === 404 ? 'Partita non trovata.' : 'Impossibile caricare la partita.'); this.loading.set(false); this.applySeo(id); },
    });
  }

  private applySeo(id: number): void {
    const p = this.data()?.partita;
    if (!p) {
      this.seo.update({
        title: 'Partita non trovata | Torneo Baone',
        description: 'La partita richiesta non è disponibile. Consulta il calendario del Torneo Baone per vedere tutte le partite di calcio a 5.',
        path: `/partita/${id || 0}`,
        robots: 'noindex, nofollow',
      });
      return;
    }
    const casa = p.nome_casa || 'Squadra casa';
    const osp = p.nome_osp || 'Squadra ospite';
    const score = (p.giocata && p.gol_casa != null && p.gol_osp != null) ? ` ${p.gol_casa}-${p.gol_osp}` : '';
    const title = `${casa} vs ${osp}${score} | Torneo Baone`;
    const description = `Tabellino di ${casa} vs ${osp} al Torneo Baone: risultato, marcatori ed eventi della partita di calcio a 5.`;
    this.seo.update({
      title: title.length > 60 ? `${casa} vs ${osp} | Torneo Baone` : title,
      description: description.length > 160 ? description.slice(0, 157).trimEnd() + '...' : description,
      path: `/partita/${p.id}`,
      jsonLd: this.seo.buildBreadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Calendario', path: '/calendario' },
        { name: `${casa} vs ${osp}`, path: `/partita/${p.id}` },
      ]),
    });
  }

  winner(): 'casa' | 'osp' | null {
    const p = this.data()?.partita;
    if (!p || !p.giocata || p.gol_casa == null || p.gol_osp == null) return null;
    if (p.gol_casa > p.gol_osp) return 'casa';
    if (p.gol_osp > p.gol_casa) return 'osp';
    return null;
  }

  badgeClass(nome: string): string {
    switch ((nome || '').toLowerCase()) {
      case 'girone': return 'fase-girone';
      case 'playoff': return 'fase-playoff';
      case 'semifinale': return 'fase-semifinal';
      default: return 'fase-final';
    }
  }

  formatDate(value: string | null | undefined): string {
    if (!value) return 'Da definire';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Da definire';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
}
