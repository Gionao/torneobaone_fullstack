import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../data/archivio.api';
import { MediaAlbum, MediaEdizione, MediaFile, MediaGiornata } from '../../data/archivio.models';
import { AuthSrcDirective } from '../../../../shared/ui/auth-image/auth-src.directive';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-archivio-galleria',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AuthSrcDirective],
  templateUrl: './galleria.component.html',
  styleUrl: './galleria.component.scss',
})
export class GalleriaComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly edizioni = signal<MediaEdizione[]>([]);
  readonly giornate = signal<MediaGiornata[]>([]);
  readonly albums = signal<MediaAlbum[]>([]);
  readonly files = signal<MediaFile[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pages = signal(1);

  selectedEdizioneId: number | null = null;
  selectedGiornataId: number | null = null;
  selectedAlbumId: number | null = null;
  tipoFilter: '' | 'foto' | 'video' = '';
  search = '';

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    this.selectedEdizioneId = qp.get('edizioneId') ? Number(qp.get('edizioneId')) : null;
    this.selectedGiornataId = qp.get('giornataId') ? Number(qp.get('giornataId')) : null;
    this.selectedAlbumId = qp.get('albumId') ? Number(qp.get('albumId')) : null;
    this.tipoFilter = (qp.get('tipo') as any) || '';
    this.search = qp.get('q') || '';
    this.page.set(qp.get('page') ? Number(qp.get('page')) : 1);
    this.loadEdizioni();
  }

  loadEdizioni(): void {
    this.api.listEdizioni().subscribe({
      next: (r) => {
        this.edizioni.set(r.edizioni);
        if (this.selectedEdizioneId) this.loadGiornate(this.selectedEdizioneId, false);
        else if (r.edizioni.length) { this.selectedEdizioneId = r.edizioni[0].id; this.loadGiornate(this.selectedEdizioneId, true); }
      },
      error: (err) => this.error.set(err?.error?.message ?? 'Errore caricamento edizioni.'),
    });
  }

  onEdizioneChange(): void {
    this.selectedGiornataId = null; this.selectedAlbumId = null; this.albums.set([]); this.files.set([]);
    if (this.selectedEdizioneId) this.loadGiornate(this.selectedEdizioneId, true);
    else { this.giornate.set([]); this.syncUrl(); }
  }

  loadGiornate(edizioneId: number, autoSelect: boolean): void {
    this.api.listGiornate(edizioneId).subscribe({
      next: (r) => {
        this.giornate.set(r.giornate);
        if (autoSelect) { const first = r.giornate[0]; this.selectedGiornataId = first?.id ?? null; this.selectedAlbumId = null; }
        if (this.selectedGiornataId) this.loadAlbums(this.selectedGiornataId, autoSelect || !this.selectedAlbumId);
        else { this.albums.set([]); this.files.set([]); this.syncUrl(); }
      },
      error: (err) => this.error.set(err?.error?.message ?? 'Errore caricamento giornate.'),
    });
  }

  onGiornataChange(): void {
    this.selectedAlbumId = null; this.files.set([]);
    if (this.selectedGiornataId) this.loadAlbums(this.selectedGiornataId, true);
    else { this.albums.set([]); this.syncUrl(); }
  }

  loadAlbums(giornataId: number, autoSelect: boolean): void {
    this.api.listAlbum({ giornataId }).subscribe({
      next: (r) => {
        this.albums.set(r.album);
        if (autoSelect) this.selectedAlbumId = r.album[0]?.id ?? null;
        if (this.selectedAlbumId) this.loadFiles();
        else { this.files.set([]); this.total.set(0); this.syncUrl(); }
      },
      error: (err) => this.error.set(err?.error?.message ?? 'Errore caricamento album.'),
    });
  }

  onAlbumChange(): void { this.page.set(1); this.loadFiles(); }
  applyFilters(): void { this.page.set(1); this.loadFiles(); }

  loadFiles(): void {
    if (!this.selectedAlbumId) { this.files.set([]); return; }
    this.loading.set(true);
    this.syncUrl();
    this.api.listFiles({ albumId: this.selectedAlbumId, page: this.page(), limit: 48, tipo: this.tipoFilter || undefined, q: this.search || undefined })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (r) => { this.files.set(r.files); this.total.set(r.total); this.pages.set(r.pages); },
        error: (err) => this.error.set(err?.error?.message ?? 'Errore caricamento file.'),
      });
  }

  prev(): void { if (this.page() > 1) { this.page.set(this.page() - 1); this.loadFiles(); } }
  next(): void { if (this.page() < this.pages()) { this.page.set(this.page() + 1); this.loadFiles(); } }
  thumbUrl(id: number): string { return this.api.fileThumbUrl(id); }

  download(file: MediaFile): void {
    this.api.openFileBlob(file.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.nome_originale || file.nome_file || 'file';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      },
      error: () => this.error.set('Download non riuscito.'),
    });
  }

  async removeFile(file: MediaFile): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Sposta nel cestino',
      message: `Spostare "${file.nome_originale}" nel cestino?`,
      confirmText: 'Sposta nel cestino',
      tone: 'danger',
    });
    if (!ok) return;
    this.api.deleteFile(file.id).subscribe({
      next: () => this.loadFiles(),
      error: (err) => this.error.set(err?.error?.message ?? 'Eliminazione non riuscita.'),
    });
  }

  syncUrl(): void {
    const qp: any = {};
    if (this.selectedEdizioneId) qp.edizioneId = this.selectedEdizioneId;
    if (this.selectedGiornataId) qp.giornataId = this.selectedGiornataId;
    if (this.selectedAlbumId) qp.albumId = this.selectedAlbumId;
    if (this.tipoFilter) qp.tipo = this.tipoFilter;
    if (this.search) qp.q = this.search;
    if (this.page() > 1) qp.page = this.page();
    this.router.navigate([], { relativeTo: this.route, queryParams: qp, replaceUrl: true });
  }
}
