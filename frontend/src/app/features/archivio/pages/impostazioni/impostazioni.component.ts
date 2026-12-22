import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../data/archivio.api';

@Component({
  selector: 'app-archivio-impostazioni',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './impostazioni.component.html',
  styleUrl: './impostazioni.component.scss',
})
export class ImpostazioniComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly saved = signal(false);

  model = {
    'archivio.nome': '',
    'archivio.descrizione': '',
    'archivio.pubblico_abilitato': '1',
    'archivio.max_upload_mb': '200',
  } as Record<string, string>;

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.getArchivioImpostazioni().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.model = { ...this.model, ...(r.impostazioni ?? {}) }; this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? 'Impossibile caricare le impostazioni.'),
    });
  }

  save(): void {
    this.saving.set(true); this.saved.set(false); this.error.set('');
    this.api.saveArchivioImpostazioni({ ...this.model }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.saved.set(true),
      error: (err) => this.error.set(err?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }
}
