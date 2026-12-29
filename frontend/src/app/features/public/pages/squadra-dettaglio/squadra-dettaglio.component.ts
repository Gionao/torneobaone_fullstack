import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { SquadreApi } from '@core/api/squadre.api';
import { SeoService } from '@core/seo/seo.service';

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
  private readonly seo = inject(SeoService);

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
        this.applySeo();
      },
      error: () => { this.error = 'Squadra non trovata'; this.loading = false; this.applySeo(); },
    });
  }

  private applySeo(): void {
    const nome = String(this.squadra?.nome ?? '').trim();
    if (!nome) {
      this.seo.update({
        title: 'Squadra non trovata | Torneo Baone',
        description: 'La squadra richiesta non è disponibile. Scopri tutte le squadre del Torneo Baone di calcio a 5 a Baone.',
        path: `/squadra/${this.id}`,
        robots: 'noindex, nofollow',
      });
      return;
    }
    const title = `${nome} - Scheda squadra | Torneo Baone`;
    const description = `Rosa, risultati e statistiche della squadra ${nome} al Torneo Baone di calcio a 5. Scopri il percorso e le partite della squadra.`;
    this.seo.update({
      title: title.length > 60 ? `${nome} | Torneo Baone` : title,
      description: description.length > 160 ? description.slice(0, 157).trimEnd() + '...' : description,
      path: `/squadra/${this.id}`,
      image: this.logoSquadra || undefined,
      jsonLd: this.seo.buildBreadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Squadre', path: '/squadre' },
        { name: nome, path: `/squadra/${this.id}` },
      ]),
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
