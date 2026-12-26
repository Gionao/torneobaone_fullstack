import { CommonModule, DecimalPipe } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { ClassificaApi } from '@core/api/classifica.api';
import { PartiteApi } from '@core/api/partite.api';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, DecimalPipe, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly partiteApi = inject(PartiteApi);
  private readonly classificaApi = inject(ClassificaApi);
  private readonly http = inject(HttpClient);

  @ViewChild('heroVideo') heroVideo?: ElementRef<HTMLVideoElement>;

  data_torneo = '2027-07-12 21:00:00';
  partitaLiveHome: any = null;
  partitaInEvidenza: any = null;
  anteprimaClassifica: any[] = [];
  altreProssime: any[] = [];
  ultimi: any[] = [];
  menuPreview: { category: string; department: string; products: any[] }[] = [];
  readonly contentReady = signal(false);
  readonly videoEnded = signal(false);
  private countdownInterval?: ReturnType<typeof setInterval>;
  private introTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    const reduceMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion) {
      this.contentReady.set(true);
      this.videoEnded.set(true);
      this.setIntroPending(false);
    } else {
      this.setIntroPending(true);
      this.introTimer = setTimeout(() => {
        this.contentReady.set(true);
        this.setIntroPending(false);
      }, 1000);
    }

    this.partiteApi.listCalendario().subscribe({
      next: ({ partite }) => {
        const map = (p: any) => ({ ...p, casa: p.nome_casa ?? p.casa, ospite: p.nome_osp ?? p.ospite });
        const now = Date.now();
        const upcoming = partite.map(map).filter((p: any) => !p.giocata).sort((a: any, b: any) => new Date(a.data_ora ?? 0).getTime() - new Date(b.data_ora ?? 0).getTime());
        const played = partite.map(map).filter((p: any) => p.giocata).sort((a: any, b: any) => new Date(b.data_ora ?? 0).getTime() - new Date(a.data_ora ?? 0).getTime());
        this.partitaLiveHome = upcoming.find((p: any) => p.data_ora && new Date(p.data_ora).getTime() <= now) ?? null;
        this.partitaInEvidenza = upcoming.find((p: any) => !this.partitaLiveHome || p.id !== this.partitaLiveHome.id) ?? upcoming[0] ?? null;
        this.altreProssime = upcoming.filter((p: any) => p !== this.partitaInEvidenza && p !== this.partitaLiveHome).slice(0, 4);
        this.ultimi = played.slice(0, 3);
        this.tickCountdown();
      },
      error: () => undefined,
    });
    this.classificaApi.get().subscribe({
      next: ({ rows }) => { this.anteprimaClassifica = rows.slice(0, 4); },
      error: () => undefined,
    });
    this.http.get<{ categories: any[]; products: any[] }>('/api/public/menu').subscribe({
      next: ({ categories, products }) => {
        const byCat = new Map<number, any[]>();
        for (const p of products ?? []) {
          const arr = byCat.get(p.category_id) ?? [];
          arr.push(p);
          byCat.set(p.category_id, arr);
        }
        // Un paio di prodotti per categoria (già ordinati per popolarità dal backend).
        this.menuPreview = (categories ?? [])
          .map((c: any) => ({ category: c.name, department: c.department, products: (byCat.get(c.id) ?? []).slice(0, 2) }))
          .filter((g) => g.products.length > 0);
      },
      error: () => undefined,
    });
  }

  ngAfterViewInit(): void {
    this.tickCountdown();
    this.countdownInterval = setInterval(() => this.tickCountdown(), 1000);

    const reduceMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      const video = this.heroVideo?.nativeElement;
      if (video) {
        video.pause();
        video.removeAttribute('autoplay');
      }
      this.videoEnded.set(true);
    }
  }

  ngOnDestroy(): void {
    if (this.countdownInterval) clearInterval(this.countdownInterval);
    if (this.introTimer) clearTimeout(this.introTimer);
    this.setIntroPending(false);
  }

  skipIntro(): void {
    if (this.introTimer) clearTimeout(this.introTimer);
    this.contentReady.set(true);
    this.setIntroPending(false);
  }

  onVideoEnded(): void {
    this.videoEnded.set(true);
  }

  private setIntroPending(pending: boolean): void {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('public-home-intro-pending', pending);
  }

  private tickCountdown(): void {
    const targetSource = this.partitaInEvidenza?.data_ora ?? this.data_torneo;
    const target = new Date(String(targetSource).replace(' ', 'T')).getTime();
    const element = document.getElementById('countdown');
    const nextMatch = document.getElementById('next-match-countdown');
    if (Number.isNaN(target)) return;
    const diff = target - Date.now();
    if (element) {
      if (diff <= 0) {
        element.innerHTML = '<span style="color:var(--gold);font-family:\'Barlow Condensed\',sans-serif;font-size:1.4rem;letter-spacing:.1em">🏆 TORNEO IN CORSO!</span>';
      } else {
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
    }
    if (nextMatch) {
      if (diff <= 0) nextMatch.textContent = 'È il momento della partita!';
      else {
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        nextMatch.textContent = d > 0 ? `Mancano ${d}g ${h}h ${m}m` : `Mancano ${h}h ${m}m`;
      }
    }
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
