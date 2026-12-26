import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../data/archivio.api';
import { MediaFile } from '../../data/archivio.models';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-cestino',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './cestino.component.html',
  styleUrl: './cestino.component.scss',
})
export class CestinoComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly items = signal<MediaFile[]>([]);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.listCestino().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.items.set(r.files ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? 'Impossibile caricare il cestino.'),
    });
  }

  restore(item: MediaFile): void {
    this.api.restoreFile(item.id).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'Ripristino non riuscito.'),
    });
  }

  async purge(item: MediaFile): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Elimina definitivamente',
      message: `Eliminare definitivamente "${item.nome_originale}"? L'azione non è reversibile.`,
      confirmText: 'Elimina definitivamente',
      tone: 'danger',
    });
    if (!ok) return;
    this.api.purgeFile(item.id).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'Eliminazione non riuscita.'),
    });
  }

  async emptyAll(): Promise<void> {
    if (!this.items().length) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Svuota cestino',
      message: 'Svuotare il cestino? Tutti i file verranno eliminati definitivamente.',
      confirmText: 'Svuota cestino',
      tone: 'danger',
    });
    if (!ok) return;
    this.api.emptyCestino().subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'Svuotamento non riuscito.'),
    });
  }
}
