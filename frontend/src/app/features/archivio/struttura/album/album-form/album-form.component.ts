import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../../data/archivio.api';
import { MediaEdizione, MediaGiornata } from '../../../data/archivio.models';

@Component({
  selector: 'app-album-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './album-form.component.html',
  styleUrl: './album-form.component.scss',
})
export class AlbumFormComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly isEdit = signal(false);
  readonly edizioni = signal<MediaEdizione[]>([]);
  readonly giornate = signal<MediaGiornata[]>([]);
  id: number | null = null;
  selectedEdizioneId: number | null = null;
  model = { id_giornata: null as number | null, nome: '', descrizione: '', ordine: 0 };

  ngOnInit(): void {
    this.api.listEdizioni().subscribe({ next: (r) => this.edizioni.set(r.edizioni) });
    const raw = this.route.snapshot.paramMap.get('id');
    const qpG = this.route.snapshot.queryParamMap.get('giornataId');
    if (qpG) this.model.id_giornata = Number(qpG);
    if (raw) {
      this.isEdit.set(true);
      this.id = Number(raw);
      this.loading.set(true);
      this.api.getAlbum(this.id).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => {
          const a = r.album;
          this.model = { id_giornata: a.id_giornata, nome: a.nome, descrizione: a.descrizione ?? '', ordine: a.ordine ?? 0 };
          this.selectedEdizioneId = a.id_edizione ?? null;
          if (this.selectedEdizioneId) this.loadGiornate(this.selectedEdizioneId);
        },
        error: (err) => this.error.set(err?.error?.message ?? 'Album non trovato.'),
      });
    }
  }

  onEdizioneChange(): void {
    this.model.id_giornata = null;
    this.giornate.set([]);
    if (this.selectedEdizioneId) this.loadGiornate(this.selectedEdizioneId);
  }

  loadGiornate(edizioneId: number): void {
    this.api.listGiornate(edizioneId).subscribe({ next: (r) => this.giornate.set(r.giornate) });
  }

  save(): void {
    this.saving.set(true); this.error.set('');
    const payload = { ...this.model, id_giornata: Number(this.model.id_giornata), ordine: Number(this.model.ordine), descrizione: this.model.descrizione || null } as any;
    const req = this.isEdit() && this.id ? this.api.updateAlbum(this.id, payload) : this.api.createAlbum(payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.router.navigate(['/archivio/album'], { queryParams: { giornataId: this.model.id_giornata } }),
      error: (err) => this.error.set(err?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }
}
