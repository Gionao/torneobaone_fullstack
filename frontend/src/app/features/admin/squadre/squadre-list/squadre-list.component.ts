import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminSquadra, SquadreApi } from '@core/api/squadre.api';

@Component({
  selector: 'app-squadre-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './squadre-list.component.html',
  styleUrl: './squadre-list.component.scss',
})
export class SquadreListComponent implements OnInit {
  private readonly api = inject(SquadreApi);
  readonly rows = signal<AdminSquadra[]>([]);
  readonly loading = signal(false);
  readonly busy = signal<number | null>(null);
  readonly error = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.list().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: result => { this.rows.set(result.squadre ?? []); this.error.set(''); },
      error: err => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare le squadre.'),
    });
  }

  review(team: AdminSquadra, approve: boolean): void {
    const verb = approve ? 'approvare' : 'respingere';
    if (this.busy() !== null || !globalThis.confirm(`Vuoi ${verb} la richiesta di ${team.nome}?`)) return;
    this.busy.set(team.id);
    this.error.set('');
    this.api.setAuthorization(team.id, approve).pipe(finalize(() => this.busy.set(null))).subscribe({
      next: () => this.load(),
      error: err => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile aggiornare la richiesta.'),
    });
  }

  statusLabel(status: string): string {
    return ({ in_attesa: 'In attesa', approvata: 'Approvata', respinta: 'Respinta', sospesa: 'Sospesa' } as Record<string, string>)[status] ?? status;
  }
}
