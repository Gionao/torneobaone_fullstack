import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../data/archivio.api';
import { ArchivioPanoramica } from '../../data/archivio.models';
import { AuthSrcDirective } from '../../../../shared/ui/auth-image/auth-src.directive';

@Component({
  selector: 'app-archivio-panoramica',
  standalone: true,
  imports: [CommonModule, RouterLink, AuthSrcDirective],
  templateUrl: './panoramica.component.html',
  styleUrl: './panoramica.component.scss',
})
export class PanoramicaComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly data = signal<ArchivioPanoramica | null>(null);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.getPanoramica().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (res) => { this.data.set(res); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? 'Impossibile caricare la panoramica archivio.'),
    });
  }

  thumbUrl(id: number): string { return this.api.fileThumbUrl(id); }

  formatBytes(bytes: number): string {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0; let v = bytes;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
  }
}
