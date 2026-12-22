import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../../data/archivio.api';
import { MediaEdizione } from '../../../data/archivio.models';

@Component({
  selector: 'app-edizioni-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './edizioni-list.component.html',
  styleUrl: './edizioni-list.component.scss',
})
export class EdizioniListComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly items = signal<MediaEdizione[]>([]);

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.api.listEdizioni().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => this.items.set(r.edizioni),
      error: (err) => this.error.set(err?.error?.message ?? 'Errore caricamento edizioni.'),
    });
  }
  remove(item: MediaEdizione): void {
    if (!confirm(`Eliminare l'edizione "${item.nome}"?`)) return;
    this.api.deleteEdizione(item.id).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'Eliminazione non riuscita.'),
    });
  }
}
