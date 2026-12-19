import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

interface Row { id: number; username: string; nome: string | null; cognome: string | null; email: string | null; attivo: boolean; is_super_admin: boolean; area: string | null; ruolo: string | null; station_name: string | null; }

@Component({
  selector: 'app-sector-users',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './sector-users.component.html',
  styleUrl: './sector-users.component.scss',
})
export class SectorUsersComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  readonly sector = signal('');
  readonly rows = signal<Row[]>([]);
  readonly ruoli = signal<string[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => { this.sector.set(p.get('sector') ?? ''); this.load(); });
  }
  load(): void {
    const s = this.sector();
    if (!s) return;
    this.loading.set(true);
    this.http.get<{ staff: Row[]; ruoli?: string[] }>(`/api/admin/staff/settore/${s}`).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.staff ?? []); this.ruoli.set(r.ruoli ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare il settore.'),
    });
  }
  label(): string { return ({ torneo: 'Torneo', partite: 'Partite', pos: 'POS', archivio: 'Archivio' } as Record<string,string>)[this.sector()] ?? this.sector(); }
}
