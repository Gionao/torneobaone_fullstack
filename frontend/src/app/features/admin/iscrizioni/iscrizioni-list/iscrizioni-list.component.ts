import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { IscrizioneAdminRow, IscrizioniApi } from '@core/api/iscrizioni.api';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-iscrizioni-list',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './iscrizioni-list.component.html',
  styleUrl: './iscrizioni-list.component.scss',
})
export class IscrizioniListComponent implements OnInit {
  private readonly api = inject(IscrizioniApi);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly rows = signal<IscrizioneAdminRow[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly query = signal('');
  readonly status = signal('');
  readonly updating = signal<number | null>(null);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.list({ q: this.query().trim(), stato: this.status() }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.rows.set(response.iscrizioni ?? []),
      error: err => this.error.set(err?.error?.message ?? 'Impossibile caricare le iscrizioni.'),
    });
  }

  async cancel(row: IscrizioneAdminRow): Promise<void> {
    if (row.stato_iscrizione === 'annullato' || this.updating() !== null) return;
    const ok = await this.confirmDialog.confirm({ title: 'Annulla iscrizione', message: `Annullare l’iscrizione di ${row.nome} ${row.cognome}?`, confirmText: 'Annulla iscrizione', tone: 'danger' });
    if (!ok) return;
    this.updating.set(row.id);
    this.error.set('');
    this.api.updateStatus(row.id, 'annullato').pipe(finalize(() => this.updating.set(null))).subscribe({
      next: () => this.load(),
      error: err => this.error.set(err?.error?.message ?? 'Impossibile aggiornare lo stato dell’iscrizione.'),
    });
  }

  statusLabel(status: string): string {
    return ({ invitato: 'Invitato', email_da_verificare: 'Email da verificare', in_attesa_genitore: 'In attesa genitore', completo: 'Completa', annullato: 'Annullata' } as Record<string, string>)[status] ?? status;
  }
}
