import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PartiteApi, PartitaDettaglioResponse } from '@core/api/partite.api';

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

  readonly loading = signal(true);
  readonly error = signal('');
  readonly data = signal<PartitaDettaglioResponse | null>(null);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      this.error.set('Partita non trovata.');
      this.loading.set(false);
      return;
    }
    this.api.getDetail(id).subscribe({
      next: (res) => { this.data.set(res); this.loading.set(false); },
      error: (err) => { this.error.set(err?.status === 404 ? 'Partita non trovata.' : 'Impossibile caricare la partita.'); this.loading.set(false); },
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
