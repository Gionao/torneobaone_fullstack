import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

interface PublicEdizione {
  id: number; nome: string; anno: number; descrizione?: string | null;
  giornate_count: number; album_count: number; foto_count: number; video_count: number; cover_file_id?: number | null;
}
interface PublicGiornata { id: number; nome: string; data_evento?: string | null; file_count: number; cover_file_id?: number | null; }
interface PublicAlbum { id: number; id_giornata: number; nome: string; descrizione?: string | null; file_count: number; cover_file_id?: number | null; }
interface PublicFile { id: number; tipo: 'foto'|'video'; nome_originale: string; }

@Component({
  selector: 'app-foto',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './foto.component.html',
  styleUrl: './foto.component.scss',
})
export class FotoComponent implements OnInit {
  private readonly http = inject(HttpClient);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly edizioni = signal<PublicEdizione[]>([]);
  readonly selectedEdizione = signal<PublicEdizione | null>(null);
  readonly giornate = signal<PublicGiornata[]>([]);
  readonly albums = signal<PublicAlbum[]>([]);
  readonly selectedAlbum = signal<PublicAlbum | null>(null);
  readonly files = signal<PublicFile[]>([]);
  readonly filesLoading = signal(false);
  readonly preview = signal<PublicFile | null>(null);

  ngOnInit(): void { this.loadEdizioni(); }

  loadEdizioni(): void {
    this.loading.set(true);
    this.http.get<{ edizioni: PublicEdizione[] }>('/api/public/archivio/edizioni')
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (r) => this.edizioni.set(r.edizioni),
        error: () => this.error.set('Impossibile caricare l\'archivio fotografico.'),
      });
  }

  openEdizione(e: PublicEdizione): void {
    this.selectedEdizione.set(e);
    this.selectedAlbum.set(null);
    this.files.set([]);
    this.loading.set(true);
    this.http.get<any>(`/api/public/archivio/edizioni/${e.id}`)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (r) => { this.giornate.set(r.giornate ?? []); this.albums.set(r.albums ?? []); },
        error: () => this.error.set('Impossibile caricare l\'edizione.'),
      });
  }

  backToEdizioni(): void { this.selectedEdizione.set(null); this.selectedAlbum.set(null); this.files.set([]); this.giornate.set([]); this.albums.set([]); }
  backToAlbums(): void { this.selectedAlbum.set(null); this.files.set([]); }

  albumsForGiornata(gId: number): PublicAlbum[] { return this.albums().filter(a => a.id_giornata === gId); }

  openAlbum(a: PublicAlbum): void {
    this.selectedAlbum.set(a);
    this.filesLoading.set(true);
    this.http.get<any>(`/api/public/archivio/album/${a.id}?limit=200`)
      .pipe(finalize(() => this.filesLoading.set(false)))
      .subscribe({
        next: (r) => this.files.set(r.files ?? []),
        error: () => this.error.set('Impossibile caricare le foto dell\'album.'),
      });
  }

  thumbUrl(id: number): string { return `/api/public/archivio/file/${id}/thumb`; }
  fileUrl(id: number): string { return `/api/public/archivio/file/${id}/download`; }
  openPreview(f: PublicFile): void { this.preview.set(f); }
  closePreview(): void { this.preview.set(null); }
}
