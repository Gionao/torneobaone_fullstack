import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PartiteApi } from '@core/api/partite.api';

@Component({
  selector: 'app-calendario',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './calendario.component.html',
  styleUrl: './calendario.component.scss',
})
export class CalendarioComponent implements OnInit {
  private readonly api = inject(PartiteApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  totalePartite = 0;
  partite: any[] = [];
  allPartite: any[] = [];
  fasiDisponibili: string[] = [];
  fasiMostrate: { nome: string; partite: any[] }[] = [];
  squadreDisponibili: { id: number; nome: string }[] = [];
  filtro = 'tutte';
  stato = 'tutte';
  squadra: string | number = 'tutte';

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((q) => {
      this.filtro = q.get('fase') || 'tutte';
      this.stato = q.get('stato') || 'tutte';
      const sq = q.get('squadra');
      this.squadra = sq && /^\d+$/.test(sq) ? Number(sq) : 'tutte';
      this.apply();
    });
    this.api.listCalendario().subscribe({
      next: (res) => {
        this.allPartite = res.partite ?? [];
        this.totalePartite = res.totale ?? this.allPartite.length;
        this.fasiDisponibili = res.fasi ?? Array.from(new Set(this.allPartite.map((p) => p.fase_nome)));
        const map = new Map<number, string>();
        for (const p of this.allPartite) { map.set(Number(p.id_squadra_casa), p.nome_casa); map.set(Number(p.id_squadra_osp), p.nome_osp); }
        this.squadreDisponibili = Array.from(map.entries()).map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
        this.apply();
      },
      error: () => { this.allPartite = []; this.partite = []; this.fasiMostrate = []; },
    });
  }

  apply(): void {
    let list = [...this.allPartite];
    if (this.stato === 'giocate') list = list.filter((p) => !!p.giocata);
    if (this.stato === 'programmate') list = list.filter((p) => !p.giocata);
    if (this.squadra !== 'tutte') list = list.filter((p) => Number(p.id_squadra_casa) === Number(this.squadra) || Number(p.id_squadra_osp) === Number(this.squadra));
    this.partite = list;
    const grouped = new Map<string, any[]>();
    for (const p of list) {
      const key = String(p.fase_nome ?? 'Fase');
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push({ ...p, partitaDisabilitata: false });
    }
    const entries = Array.from(grouped.entries()).map(([nome, partite]) => ({ nome, partite }));
    this.fasiMostrate = this.filtro === 'tutte' ? entries : entries.filter((g) => g.nome === this.filtro);
  }

  navigate(next: Partial<{ fase: string; stato: string; squadra: string | number }>): void {
    const queryParams = {
      fase: next.fase ?? this.filtro,
      stato: next.stato ?? this.stato,
      squadra: String(next.squadra ?? this.squadra),
    };
    this.router.navigate([], { relativeTo: this.route, queryParams });
  }

  encodeValue(value: unknown): string { return encodeURIComponent(String(value ?? '')); }
  formatDate(value: string | null | undefined, format: string): string {
    if (!value) return 'Da definire';
    const date = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return 'Da definire';
    const pad = (n: number) => String(n).padStart(2, '0');
    return format.replace('d', pad(date.getDate())).replace('m', pad(date.getMonth() + 1))
      .replace('Y', String(date.getFullYear())).replace('H', pad(date.getHours())).replace('i', pad(date.getMinutes()));
  }
  phaseClass(name: string): string {
    switch ((name || '').toLowerCase()) {
      case 'girone': return 'fase-girone';
      case 'playoff': return 'fase-playoff';
      case 'semifinale': return 'fase-semifinal';
      default: return 'fase-final';
    }
  }
  winner(match: any): string | null {
    if (!match.giocata || match.gol_casa === null || match.gol_osp === null) return null;
    if (match.gol_casa > match.gol_osp) return 'casa';
    if (match.gol_osp > match.gol_casa) return 'osp';
    return null;
  }
}
