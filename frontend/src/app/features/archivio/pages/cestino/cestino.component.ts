import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../data/archivio.api';
import { MediaFile } from '../../data/archivio.models';

@Component({
  selector: 'app-cestino',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './cestino.component.html',
  styleUrl: './cestino.component.scss',
})
export class CestinoComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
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

  purge(item: MediaFile): void {
    if (!confirm(`Eliminare definitivamente "${item.nome_originale}"? L'azione non è reversibile.`)) return;
    this.api.purgeFile(item.id).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'Eliminazione non riuscita.'),
    });
  }

  emptyAll(): void {
    if (!this.items().length) return;
    if (!confirm('Svuotare il cestino? Tutti i file verranno eliminati definitivamente.')) return;
    this.api.emptyCestino().subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'Svuotamento non riuscito.'),
    });
  }
}
