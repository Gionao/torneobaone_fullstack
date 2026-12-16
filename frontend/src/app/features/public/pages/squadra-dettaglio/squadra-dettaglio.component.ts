import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-squadra-dettaglio',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './squadra-dettaglio.component.html',
  styleUrl: './squadra-dettaglio.component.scss',
})
export class SquadraDettaglioComponent {
  id = 0;
  squadra: any = null;
  coloreSquadra = '#c9a84c';
  logoSquadra = '';
  inizialeSquadra = '?';
  posizione: number | null = null;
  statistiche: any = {};
  giocatori: any[] = [];
  marcatori: any[] = [];
  partite: any[] = [];
  squadraCasa = false;
  avversariaId = 0;
  avversaria = '';
  giocata = false;

  formatDate(value: string | null | undefined, format: string): string {
    if (!value) return '';
    const date = new Date(value.replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return format.replace('d', pad(date.getDate())).replace('m', pad(date.getMonth() + 1))
      .replace('Y', String(date.getFullYear())).replace('H', pad(date.getHours())).replace('i', pad(date.getMinutes()));
  }
}
