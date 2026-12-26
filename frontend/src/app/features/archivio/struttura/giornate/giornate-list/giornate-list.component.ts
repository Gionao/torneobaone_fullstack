import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../../data/archivio.api';
import { MediaGiornata } from '../../../data/archivio.models';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-giornate-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './giornate-list.component.html',
  styleUrl: './giornate-list.component.scss',
})
export class GiornateListComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly items = signal<MediaGiornata[]>([]);
  edizioneId: number | null = null;

  ngOnInit(): void {
    const raw = this.route.snapshot.queryParamMap.get('edizioneId');
    this.edizioneId = raw ? Number(raw) : null;
    this.load();
  }
  load(): void {
    this.loading.set(true);
    this.api.listGiornate(this.edizioneId ?? undefined).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => this.items.set(r.giornate),
      error: (err) => this.error.set(err?.error?.message ?? 'Errore caricamento giornate.'),
    });
  }
  async remove(item: MediaGiornata): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Elimina giornata', message: `Eliminare la giornata "${item.nome}"?`, confirmText: 'Elimina', tone: 'danger' });
    if (!ok) return;
    this.api.deleteGiornata(item.id).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'Eliminazione non riuscita.'),
    });
  }
}
