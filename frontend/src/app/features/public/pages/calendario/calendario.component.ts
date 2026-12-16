import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-calendario',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './calendario.component.html',
  styleUrl: './calendario.component.scss',
})
export class CalendarioComponent {
  totalePartite = 0;
  partite: any[] = [];
  fasiDisponibili: any[] = [];
  fasiMostrate: any[] = [];
  squadreDisponibili: any[] = [];
  filtro = 'tutte';
  stato = 'tutte';
  squadra: any = 'tutte';
  badgeClass = '';
  dataFmt = '';
  giocata = false;
  partitaDisabilitata = false;
  hasScore = false;
  vincitore: string | null = null;

  encodeValue(value: unknown): string { return encodeURIComponent(String(value ?? '')); }
  formatDate(value: string | null | undefined, format: string): string {
    if (!value) return '';
    const date = new Date(value.replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return format.replace('d', pad(date.getDate())).replace('m', pad(date.getMonth() + 1))
      .replace('Y', String(date.getFullYear())).replace('H', pad(date.getHours())).replace('i', pad(date.getMinutes()));
  }
  phaseClass(name: string): string {
    switch (name.toLowerCase()) {
      case 'girone': return 'fase-girone';
      case 'playoff': return 'fase-playoff';
      case 'semifinale': return 'fase-semifinal';
      default: return 'fase-final';
    }
  }
  winner(match: any): string | null {
    if (!match.giocata || match.gol_casa === null) return null;
    if (match.gol_casa > match.gol_osp) return 'casa';
    if (match.gol_osp > match.gol_casa) return 'osp';
    return null;
  }
}
