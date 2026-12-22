import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ArchivioApi } from './archivio.api';
import { MediaFile } from './archivio.models';

export interface UploadProgress {
  filename: string;
  status: 'pending' | 'uploading' | 'done' | 'error';
  progress: number; // 0..100
  error?: string;
  file?: MediaFile;
}

@Injectable({ providedIn: 'root' })
export class ChunkedUploadService {
  private readonly api = inject(ArchivioApi);

  async uploadFile(file: File, albumId: number, onProgress?: (p: UploadProgress) => void): Promise<MediaFile> {
    const state: UploadProgress = { filename: file.name, status: 'uploading', progress: 0 };
    onProgress?.({ ...state });

    const init = await firstValueFrom(this.api.initUpload({ albumId, filename: file.name, size: file.size }));
    const { uuid, chunkSize, numeroChunk } = init.upload;

    try {
      for (let i = 0; i < numeroChunk; i++) {
        const start = i * chunkSize;
        const end = Math.min(file.size, start + chunkSize);
        const blob = file.slice(start, end);
        await firstValueFrom(this.api.uploadChunk(uuid, i, blob));
        state.progress = Math.round(((i + 1) / numeroChunk) * 100);
        onProgress?.({ ...state });
      }
      const done = await firstValueFrom(this.api.completeUpload(uuid));
      state.status = 'done';
      state.progress = 100;
      state.file = done.file;
      onProgress?.({ ...state });
      return done.file;
    } catch (err: any) {
      state.status = 'error';
      state.error = err?.error?.message ?? err?.error?.error?.message ?? err?.message ?? 'Errore upload';
      onProgress?.({ ...state });
      // best-effort abort
      try { await firstValueFrom(this.api.abortUpload(uuid)); } catch { /* ignore */ }
      throw err;
    }
  }
}
