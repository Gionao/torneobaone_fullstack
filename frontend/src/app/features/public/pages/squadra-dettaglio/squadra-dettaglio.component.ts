import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { SquadreApi } from '@core/api/squadre.api';

@Component({
  selector: 'app-squadra-dettaglio',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './squadra-dettaglio.component.html',
  styleUrl: './squadra-dettaglio.component.scss',
})
export class SquadraDettaglioComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(SquadreApi);

  id = 0;
  squadra: any = null;
  coloreSquadra = '#c9a84c';
  logoSquadra = '';
  inizialeSquadra = '?';
  posizione: number | null = null;
  statistiche: any = {};
  capitano: { nome: string; cognome: string } | null = null;
  giocatori: any[] = [];
  marcatori: any[] = [];
  partite: any[] = [];
  loading = true;
  error = '';

  ngOnInit(): void {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.id) { this.loading = false; return; }
    this.api.detailPublic(this.id).subscribe({
      next: (res) => {
        this.squadra = res.squadra;
        this.posizione = res.posizione;
        this.statistiche = res.statistiche ?? {};
        this.capitano = res.capitano ?? null;
        this.giocatori = res.giocatori ?? [];
        this.marcatori = res.marcatori ?? [];
        this.partite = (res.partite ?? []).map((p: any) => {
          const squadraCasa = Number(p.id_squadra_casa) === this.id;
          return {
            ...p,
            avversariaId: squadraCasa ? p.id_squadra_osp : p.id_squadra_casa,
            avversaria: squadraCasa ? p.nome_osp : p.nome_casa,
            squadraCasa,
            giocata: !!p.giocata && p.gol_casa !== null,
          };
        });
        const colore = String(this.squadra?.colore ?? '');
        this.coloreSquadra = /^#[0-9a-fA-F]{6}$/.test(colore) ? colore : '#c9a84c';
        this.inizialeSquadra = (this.squadra?.nome?.charAt(0) || '?').toUpperCase();
        const logo = String(this.squadra?.logo_url ?? '').trim();
        this.logoSquadra = logo && !/^(https?:)?\/\//i.test(logo) && !logo.startsWith('/') ? `/${logo.replace(/^\/+/, '')}` : logo;
        this.loading = false;
      },
      error: () => { this.error = 'Squadra non trovata'; this.loading = false; },
    });
  }

  formatDate(value: string | null | undefined, format: string): string {
    if (!value) return '';
    const date = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return format.replace('d', pad(date.getDate())).replace('m', pad(date.getMonth() + 1))
      .replace('Y', String(date.getFullYear())).replace('H', pad(date.getHours())).replace('i', pad(date.getMinutes()));
  }
}
