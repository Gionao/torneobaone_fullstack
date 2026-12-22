import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ArchivioApi } from '../../data/archivio.api';
import { MediaAlbum, MediaEdizione, MediaGiornata } from '../../data/archivio.models';
import { ChunkedUploadService, UploadProgress } from '../../data/chunked-upload.service';

@Component({
  selector: 'app-archivio-upload',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './upload.component.html',
  styleUrl: './upload.component.scss',
})
export class UploadComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly uploader = inject(ChunkedUploadService);
  private readonly route = inject(ActivatedRoute);

  readonly edizioni = signal<MediaEdizione[]>([]);
  readonly giornate = signal<MediaGiornata[]>([]);
  readonly albums = signal<MediaAlbum[]>([]);
  readonly items = signal<UploadProgress[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly dragOver = signal(false);

  selectedEdizioneId: number | null = null;
  selectedGiornataId: number | null = null;
  selectedAlbumId: number | null = null;

  ngOnInit(): void {
    const qpAlbum = this.route.snapshot.queryParamMap.get('albumId');
    if (qpAlbum) this.selectedAlbumId = Number(qpAlbum);
    this.api.listEdizioni().subscribe({
      next: (r) => {
        this.edizioni.set(r.edizioni);
        if (r.edizioni.length && !this.selectedEdizioneId) {
          this.selectedEdizioneId = r.edizioni[0].id;
          this.onEdizioneChange();
        }
      },
    });
  }

  onEdizioneChange(): void {
    this.selectedGiornataId = null; this.selectedAlbumId = null; this.albums.set([]);
    if (!this.selectedEdizioneId) { this.giornate.set([]); return; }
    this.api.listGiornate(this.selectedEdizioneId).subscribe({ next: (r) => { this.giornate.set(r.giornate); if (r.giornate[0]) { this.selectedGiornataId = r.giornate[0].id; this.onGiornataChange(); } } });
  }
  onGiornataChange(): void {
    this.selectedAlbumId = null;
    if (!this.selectedGiornataId) { this.albums.set([]); return; }
    this.api.listAlbum({ giornataId: this.selectedGiornataId }).subscribe({ next: (r) => { this.albums.set(r.album); if (r.album[0]) this.selectedAlbumId = r.album[0].id; } });
  }

  onFiles(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    void this.enqueue(files);
  }

  onDragOver(ev: DragEvent): void { ev.preventDefault(); this.dragOver.set(true); }
  onDragLeave(ev: DragEvent): void { ev.preventDefault(); this.dragOver.set(false); }
  onDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.dragOver.set(false);
    const files = Array.from(ev.dataTransfer?.files ?? []);
    void this.enqueue(files);
  }

  private async enqueue(files: File[]): Promise<void> {
    if (!files.length) return;
    if (!this.selectedAlbumId) { this.error.set('Seleziona un album prima di caricare.'); return; }
    this.error.set('');
    this.busy.set(true);
    for (const file of files) {
      const entry: UploadProgress = { filename: file.name, status: 'pending', progress: 0 };
      this.items.update(list => [...list, entry]);
      const idx = this.items().length - 1;
      try {
        await this.uploader.uploadFile(file, this.selectedAlbumId, (p) => {
          this.items.update(list => list.map((it, i) => i === idx ? { ...p } : it));
        });
      } catch { /* stato già aggiornato */ }
    }
    this.busy.set(false);
  }
}
