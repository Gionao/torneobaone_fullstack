import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Row { id: number; nome: string; cognome: string; email: string | null; ruolo: string; is_portiere?: boolean; numero_maglia: number | null; stato_iscrizione: string; nome_squadra: string; id_squadra: number; }

@Component({
  selector: 'app-giocatori-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './giocatori-list.component.html',
  styleUrl: './giocatori-list.component.scss',
})
export class GiocatoriListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly rows = signal<Row[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly q = signal('');

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    let params = new HttpParams();
    if (this.q().trim()) params = params.set('q', this.q().trim());
    this.http.get<{ giocatori: Row[] }>('/api/admin/giocatori', { params }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.giocatori ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare i giocatori.'),
    });
  }
  async remove(row: Row): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Elimina giocatore', message: `Eliminare ${row.nome} ${row.cognome}?`, confirmText: 'Elimina', tone: 'danger' });
    if (!ok) return;
    this.http.delete(`/api/admin/giocatori/${row.id}`).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.'),
    });
  }
  statusLabel(s: string): string {
    return ({ invitato: 'Invitato', email_da_verificare: 'Email da verificare', in_attesa_genitore: 'Attesa genitore', completo: 'Completo', annullato: 'Annullato' } as Record<string, string>)[s] ?? s;
  }
}
