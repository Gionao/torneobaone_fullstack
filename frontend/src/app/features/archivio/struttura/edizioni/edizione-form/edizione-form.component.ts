import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../../data/archivio.api';

@Component({
  selector: 'app-edizione-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './edizione-form.component.html',
  styleUrl: './edizione-form.component.scss',
})
export class EdizioneFormComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly isEdit = signal(false);
  id: number | null = null;

  model = { nome: '', anno: new Date().getFullYear(), descrizione: '', data_inizio: '', data_fine: '', attiva: true };

  ngOnInit(): void {
    const raw = this.route.snapshot.paramMap.get('id');
    if (raw) {
      this.isEdit.set(true);
      this.id = Number(raw);
      this.loading.set(true);
      this.api.getEdizione(this.id).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => {
          const e = r.edizione;
          this.model = {
            nome: e.nome,
            anno: e.anno,
            descrizione: e.descrizione ?? '',
            data_inizio: (e.data_inizio ?? '').slice(0, 10),
            data_fine: (e.data_fine ?? '').slice(0, 10),
            attiva: e.attiva,
          };
        },
        error: (err) => this.error.set(err?.error?.message ?? 'Edizione non trovata.'),
      });
    }
  }

  save(): void {
    this.saving.set(true);
    this.error.set('');
    const payload = {
      nome: this.model.nome,
      anno: Number(this.model.anno),
      descrizione: this.model.descrizione || null,
      data_inizio: this.model.data_inizio || null,
      data_fine: this.model.data_fine || null,
      attiva: this.model.attiva,
    };
    const req = this.isEdit() && this.id
      ? this.api.updateEdizione(this.id, payload)
      : this.api.createEdizione(payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.router.navigate(['/archivio/edizioni']),
      error: (err) => this.error.set(err?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }
}
