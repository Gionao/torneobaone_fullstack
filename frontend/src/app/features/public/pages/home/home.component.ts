import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, OnDestroy } from '@angular/core';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements AfterViewInit, OnDestroy {
  data_torneo = '2027-07-12 21:00:00';
  partitaLiveHome: any = null;
  partitaInEvidenza: any = null;
  anteprimaClassifica: any[] = [];
  altreProssime: any[] = [];
  ultimi: any[] = [];
  private countdownInterval?: ReturnType<typeof setInterval>;

  ngAfterViewInit(): void {
    this.tickCountdown();
    this.countdownInterval = setInterval(() => this.tickCountdown(), 1000);
  }

  ngOnDestroy(): void { if (this.countdownInterval) clearInterval(this.countdownInterval); }

  private tickCountdown(): void {
    const target = new Date(this.data_torneo.replace(' ', 'T')).getTime();
    const element = document.getElementById('countdown');
    if (!element || Number.isNaN(target)) return;
    const diff = target - Date.now();
    if (diff <= 0) {
      element.innerHTML = '<span style="color:var(--gold);font-family:\'Barlow Condensed\',sans-serif;font-size:1.4rem;letter-spacing:.1em">🏆 TORNEO IN CORSO!</span>';
      return;
    }
    const pad = (value: number) => String(value).padStart(2, '0');
    const values: Record<string, number> = {
      'cd-days': Math.floor(diff / 86400000),
      'cd-hours': Math.floor((diff % 86400000) / 3600000),
      'cd-mins': Math.floor((diff % 3600000) / 60000),
      'cd-secs': Math.floor((diff % 60000) / 1000),
    };
    for (const [id, value] of Object.entries(values)) {
      const output = document.getElementById(id);
      if (output) output.textContent = pad(value);
    }
  }

  formatDate(value: string | null | undefined, format: string): string {
    if (!value) return '';
    const date = new Date(value.replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return '';
    if (format === 'c') return date.toISOString();
    const pad = (n: number) => String(n).padStart(2, '0');
    return format.replace('d', pad(date.getDate())).replace('m', pad(date.getMonth() + 1))
      .replace('Y', String(date.getFullYear())).replace('H', pad(date.getHours())).replace('i', pad(date.getMinutes()));
  }
}
