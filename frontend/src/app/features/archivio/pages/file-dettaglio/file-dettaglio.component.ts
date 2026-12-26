import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../data/archivio.api';
import { MediaFile } from '../../data/archivio.models';
import { AuthSrcDirective } from '../../../../shared/ui/auth-image/auth-src.directive';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-file-dettaglio',
  standalone: true,
  imports: [CommonModule, RouterLink, AuthSrcDirective],
  templateUrl: './file-dettaglio.component.html',
  styleUrl: './file-dettaglio.component.scss',
})
export class FileDettaglioComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly confirmDialog = inject(ConfirmDialogService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly file = signal<MediaFile | null>(null);
  readonly deleting = signal(false);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) { this.error.set('ID file non valido.'); this.loading.set(false); return; }
    this.api.getFile(id).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => this.file.set(r.file),
      error: (err) => this.error.set(err?.error?.message ?? 'File non trovato.'),
    });
  }

  contentUrl(): string { const f = this.file(); return f ? this.api.fileContentUrl(f.id) : ''; }

  openOriginal(): void {
    const f = this.file();
    if (!f) return;
    this.api.openFileBlob(f.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => this.error.set('Impossibile aprire il file.'),
    });
  }

  formatBytes(bytes: number): string {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0; let v = bytes;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
  }

  async delete(): Promise<void> {
    const f = this.file();
    if (!f) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Sposta nel cestino',
      message: 'Spostare questo file nel cestino?',
      confirmText: 'Sposta nel cestino',
      tone: 'danger',
    });
    if (!ok) return;
    this.deleting.set(true);
    this.api.deleteFile(f.id).pipe(finalize(() => this.deleting.set(false))).subscribe({
      next: () => this.router.navigate(['/archivio/galleria'], { queryParams: { albumId: f.id_album } }),
      error: (err) => this.error.set(err?.error?.message ?? 'Errore durante l\'eliminazione.'),
    });
  }
}
