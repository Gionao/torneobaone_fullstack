import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ArchivioPanoramica, MediaAlbum, MediaEdizione, MediaFile, MediaGiornata, PaginatedFiles, UploadInitResponse } from './archivio.models';

@Injectable({ providedIn: 'root' })
export class ArchivioApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/archivio';

  // Panoramica
  getPanoramica(): Observable<ArchivioPanoramica> {
    return this.http.get<ArchivioPanoramica>(`${this.base}/panoramica`);
  }

  // Edizioni
  listEdizioni(): Observable<{ edizioni: MediaEdizione[] }> {
    return this.http.get<{ edizioni: MediaEdizione[] }>(`${this.base}/edizioni`);
  }
  getEdizione(id: number): Observable<{ edizione: MediaEdizione }> {
    return this.http.get<{ edizione: MediaEdizione }>(`${this.base}/edizioni/${id}`);
  }
  createEdizione(body: Partial<MediaEdizione>): Observable<{ edizione: MediaEdizione }> {
    return this.http.post<{ edizione: MediaEdizione }>(`${this.base}/edizioni`, body);
  }
  updateEdizione(id: number, body: Partial<MediaEdizione>): Observable<{ edizione: MediaEdizione }> {
    return this.http.put<{ edizione: MediaEdizione }>(`${this.base}/edizioni/${id}`, body);
  }
  deleteEdizione(id: number): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${this.base}/edizioni/${id}`);
  }

  // Giornate
  listGiornate(edizioneId?: number): Observable<{ giornate: MediaGiornata[] }> {
    let params = new HttpParams();
    if (edizioneId) params = params.set('edizioneId', edizioneId);
    return this.http.get<{ giornate: MediaGiornata[] }>(`${this.base}/giornate`, { params });
  }
  getGiornata(id: number): Observable<{ giornata: MediaGiornata }> {
    return this.http.get<{ giornata: MediaGiornata }>(`${this.base}/giornate/${id}`);
  }
  createGiornata(body: Partial<MediaGiornata>): Observable<{ giornata: MediaGiornata }> {
    return this.http.post<{ giornata: MediaGiornata }>(`${this.base}/giornate`, body);
  }
  updateGiornata(id: number, body: Partial<MediaGiornata>): Observable<{ giornata: MediaGiornata }> {
    return this.http.put<{ giornata: MediaGiornata }>(`${this.base}/giornate/${id}`, body);
  }
  deleteGiornata(id: number): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${this.base}/giornate/${id}`);
  }

  // Album
  listAlbum(filters?: { giornataId?: number; edizioneId?: number }): Observable<{ album: MediaAlbum[] }> {
    let params = new HttpParams();
    if (filters?.giornataId) params = params.set('giornataId', filters.giornataId);
    if (filters?.edizioneId) params = params.set('edizioneId', filters.edizioneId);
    return this.http.get<{ album: MediaAlbum[] }>(`${this.base}/album`, { params });
  }
  getAlbum(id: number): Observable<{ album: MediaAlbum }> {
    return this.http.get<{ album: MediaAlbum }>(`${this.base}/album/${id}`);
  }
  createAlbum(body: Partial<MediaAlbum>): Observable<{ album: MediaAlbum }> {
    return this.http.post<{ album: MediaAlbum }>(`${this.base}/album`, body);
  }
  updateAlbum(id: number, body: Partial<MediaAlbum>): Observable<{ album: MediaAlbum }> {
    return this.http.put<{ album: MediaAlbum }>(`${this.base}/album/${id}`, body);
  }
  deleteAlbum(id: number): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${this.base}/album/${id}`);
  }

  // Galleria / file
  listFiles(filters: { albumId?: number; giornataId?: number; edizioneId?: number; tipo?: 'foto' | 'video'; q?: string; page?: number; limit?: number }): Observable<PaginatedFiles> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v)); });
    return this.http.get<PaginatedFiles>(`${this.base}/galleria`, { params });
  }
  getFile(id: number): Observable<{ file: MediaFile }> {
    return this.http.get<{ file: MediaFile }>(`${this.base}/files/${id}`);
  }
  deleteFile(id: number): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${this.base}/files/${id}`);
  }
  fileContentUrl(id: number): string { return `${this.base}/files/${id}/download`; }
  fileThumbUrl(id: number): string { return `${this.base}/files/${id}/thumb`; }

  openFileBlob(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/files/${id}/download`, { responseType: 'blob' });
  }

  // Upload (chunked)
  initUpload(body: { albumId: number; filename: string; size: number }): Observable<UploadInitResponse> {
    return this.http.post<UploadInitResponse>(`${this.base}/upload/init`, body);
  }
  uploadChunk(uuid: string, index: number, chunk: Blob): Observable<{ ok: boolean; received: number; total: number }> {
    return this.http.put<{ ok: boolean; received: number; total: number }>(`${this.base}/upload/${uuid}/chunk/${index}`, chunk, {
      headers: { 'Content-Type': 'application/octet-stream' },
    });
  }
  completeUpload(uuid: string): Observable<{ file: MediaFile }> {
    return this.http.post<{ file: MediaFile }>(`${this.base}/upload/${uuid}/complete`, {});
  }
  abortUpload(uuid: string): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${this.base}/upload/${uuid}`);
  }

  // Cestino
  listCestino(): Observable<{ files: MediaFile[] }> {
    return this.http.get<{ files: MediaFile[] }>(`${this.base}/cestino`);
  }
  restoreFile(id: number): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>(`${this.base}/cestino/${id}/restore`, {});
  }
  purgeFile(id: number): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${this.base}/cestino/${id}`);
  }
  emptyCestino(): Observable<{ ok: boolean; deleted: number }> {
    return this.http.delete<{ ok: boolean; deleted: number }>(`${this.base}/cestino`);
  }

  // Utenti archivio
  listArchivioUtenti(): Observable<{ staff: any[]; sector: string; ruoli: string[] }> {
    return this.http.get<{ staff: any[]; sector: string; ruoli: string[] }>(`${this.base}/utenti`);
  }
  assignArchivioRuolo(id: number, role: string): Observable<{ ok: boolean }> {
    return this.http.put<{ ok: boolean }>(`${this.base}/utenti/${id}/assegnazione`, { ruolo: role });
  }
  revokeArchivioRuolo(id: number): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${this.base}/utenti/${id}/assegnazione`);
  }

  // Impostazioni
  getArchivioImpostazioni(): Observable<{ impostazioni: Record<string, string> }> {
    return this.http.get<{ impostazioni: Record<string, string> }>(`${this.base}/impostazioni`);
  }
  saveArchivioImpostazioni(body: Record<string, string>): Observable<{ ok: boolean }> {
    return this.http.put<{ ok: boolean }>(`${this.base}/impostazioni`, body);
  }

  // Public
  publicEdizioni(): Observable<{ edizioni: any[] }> {
    return this.http.get<{ edizioni: any[] }>('/api/public/archivio/edizioni');
  }
  publicEdizione(id: number): Observable<any> {
    return this.http.get<any>(`/api/public/archivio/edizioni/${id}`);
  }
  publicAlbumFiles(id: number, page = 1, limit = 48): Observable<any> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<any>(`/api/public/archivio/album/${id}`, { params });
  }
  publicThumbUrl(id: number): string { return `/api/public/archivio/file/${id}/thumb`; }
  publicFileUrl(id: number): string { return `/api/public/archivio/file/${id}/download`; }
}
