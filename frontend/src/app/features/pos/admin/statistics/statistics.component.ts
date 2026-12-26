import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [CommonModule, DatePipe, DecimalPipe],
  templateUrl: './statistics.component.html',
  styleUrl: './statistics.component.scss',
})
export class StatisticsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly data = signal<any>(null);
  ngOnInit(): void {
    this.loading.set(true);
    this.http.get('/api/pos/statistics').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => this.data.set(r),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare le statistiche.'),
    });
  }

  labelStatus(s: string): string {
    return ({ pending: 'In attesa', preparing: 'In preparazione', ready: 'Pronto', delivered: 'Consegnato', cancelled: 'Annullato' } as Record<string, string>)[s] ?? s;
  }
}
