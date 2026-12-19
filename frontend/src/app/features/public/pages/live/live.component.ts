import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LiveResponse, PartiteApi } from '@core/api/partite.api';

@Component({
  selector: 'app-live',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './live.component.html',
  styleUrl: './live.component.scss',
})
export class LiveComponent implements OnInit, OnDestroy {
  private readonly api = inject(PartiteApi);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly data = signal<LiveResponse | null>(null);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly iconeEvento: Record<string, string> = {
    gol: '⚽', gol_autorete: '⚽ (aut.)', ammonizione: '🟨', doppia_ammonizione: '🟨🟨', espulsione: '🟥', mvp: '⭐',
  };

  ngOnInit(): void {
    this.load();
    this.timer = setInterval(() => this.load(false), 10000);
  }
  ngOnDestroy(): void { if (this.timer) clearInterval(this.timer); }

  load(showLoading = true): void {
    if (showLoading) this.loading.set(true);
    this.api.getLive().subscribe({
      next: (res) => { this.data.set(res); this.loading.set(false); this.error.set(''); },
      error: () => { this.error.set('Impossibile caricare la diretta.'); this.loading.set(false); },
    });
  }

  eventiSquadra(idSquadra: number): any[] {
    const d = this.data();
    if (!d) return [];
    return d.eventi.filter((e) => Number(e.id_squadra) === Number(idSquadra));
  }

  formatDate(value: string | null | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
}
