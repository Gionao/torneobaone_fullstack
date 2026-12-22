import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../../data/archivio.api';
import { MediaEdizione } from '../../../data/archivio.models';

@Component({
  selector: 'app-giornata-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './giornata-form.component.html',
  styleUrl: './giornata-form.component.scss',
})
export class GiornataFormComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly isEdit = signal(false);
  readonly edizioni = signal<MediaEdizione[]>([]);
  id: number | null = null;
  model = { id_edizione: null as number | null, nome: '', data_evento: '', ordine: 0, note: '' };

  ngOnInit(): void {
    this.api.listEdizioni().subscribe({ next: (r) => this.edizioni.set(r.edizioni) });
    const raw = this.route.snapshot.paramMap.get('id');
    const qpEd = this.route.snapshot.queryParamMap.get('edizioneId');
    if (qpEd) this.model.id_edizione = Number(qpEd);
    if (raw) {
      this.isEdit.set(true);
      this.id = Number(raw);
      this.loading.set(true);
      this.api.getGiornata(this.id).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: (r) => {
          const g = r.giornata;
          this.model = { id_edizione: g.id_edizione, nome: g.nome, data_evento: (g.data_evento ?? '').slice(0, 10), ordine: g.ordine ?? 0, note: g.note ?? '' };
        },
        error: (err) => this.error.set(err?.error?.message ?? 'Giornata non trovata.'),
      });
    }
  }

  save(): void {
    this.saving.set(true); this.error.set('');
    const payload = { ...this.model, id_edizione: Number(this.model.id_edizione), ordine: Number(this.model.ordine), data_evento: this.model.data_evento || null, note: this.model.note || null } as any;
    const req = this.isEdit() && this.id ? this.api.updateGiornata(this.id, payload) : this.api.createGiornata(payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.router.navigate(['/archivio/giornate'], { queryParams: { edizioneId: this.model.id_edizione } }),
      error: (err) => this.error.set(err?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }
}
