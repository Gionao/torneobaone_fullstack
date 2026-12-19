import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

interface DashboardResponse {
  stats: {
    squadre: { total: number; approvate: number; in_attesa: number };
    giocatori: { total: number; completi: number };
    partite: { total: number; giocate: number; da_giocare: number };
    pagamenti: { incassato: number; confermati: number };
  };
  squadreInAttesa: Array<{ id: number; nome: string; stato_approvazione: string; created_at: string }>;
  prossimePartite: Array<{ id: number; data_ora: string | null; campo: string | null; casa_nome: string; ospite_nome: string; fase_nome: string }>;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly data = signal<DashboardResponse | null>(null);

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<DashboardResponse>('/api/admin/dashboard').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (res) => { this.data.set(res); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la dashboard.'),
    });
  }
}
