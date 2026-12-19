import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

interface Row { id: number; data_ora: string | null; campo: string | null; casa_nome: string; ospite_nome: string; fase_nome: string; gol_casa: number | null; gol_osp: number | null; giocata: boolean; }

@Component({
  selector: 'app-partite-list',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe],
  templateUrl: './partite-list.component.html',
  styleUrl: './partite-list.component.scss',
})
export class PartiteListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly rows = signal<Row[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ partite: Row[] }>('/api/admin/partite').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.partite ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare le partite.'),
    });
  }
  remove(row: Row): void {
    if (!confirm(`Eliminare la partita ${row.casa_nome} vs ${row.ospite_nome}?`)) return;
    this.http.delete(`/api/admin/partite/${row.id}`).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.') });
  }
}
