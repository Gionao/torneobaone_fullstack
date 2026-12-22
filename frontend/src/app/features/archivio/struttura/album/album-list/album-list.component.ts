import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../../data/archivio.api';
import { MediaAlbum } from '../../../data/archivio.models';

@Component({
  selector: 'app-album-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './album-list.component.html',
  styleUrl: './album-list.component.scss',
})
export class AlbumListComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly route = inject(ActivatedRoute);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly items = signal<MediaAlbum[]>([]);
  giornataId: number | null = null;
  edizioneId: number | null = null;

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    this.giornataId = qp.get('giornataId') ? Number(qp.get('giornataId')) : null;
    this.edizioneId = qp.get('edizioneId') ? Number(qp.get('edizioneId')) : null;
    this.load();
  }
  load(): void {
    this.loading.set(true);
    this.api.listAlbum({ giornataId: this.giornataId ?? undefined, edizioneId: this.edizioneId ?? undefined })
      .pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => this.items.set(r.album),
        error: (err) => this.error.set(err?.error?.message ?? 'Errore caricamento album.'),
      });
  }
  remove(item: MediaAlbum): void {
    if (!confirm(`Eliminare l'album "${item.nome}"?`)) return;
    this.api.deleteAlbum(item.id).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? 'Eliminazione non riuscita.') });
  }
}
