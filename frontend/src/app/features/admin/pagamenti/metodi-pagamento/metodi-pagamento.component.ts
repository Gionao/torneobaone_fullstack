import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Metodo { id: number; nome: string; descrizione: string | null; istruzioni: string | null; iban: string | null; ordine: number; attivo: boolean; }

@Component({
  selector: 'app-metodi-pagamento',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './metodi-pagamento.component.html',
  styleUrl: './metodi-pagamento.component.scss',
})
export class MetodiPagamentoComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly rows = signal<Metodo[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly editingId = signal<number | null>(null);

  readonly form = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.maxLength(100)]],
    descrizione: [''],
    istruzioni: [''],
    iban: [''],
    ordine: [0],
    attivo: [true],
  });

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ metodi: Metodo[] }>('/api/admin/pagamenti/metodi').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.metodi ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare i metodi.'),
    });
  }
  edit(m: Metodo): void {
    this.editingId.set(m.id);
    this.form.patchValue({ nome: m.nome, descrizione: m.descrizione ?? '', istruzioni: m.istruzioni ?? '', iban: m.iban ?? '', ordine: m.ordine ?? 0, attivo: m.attivo });
  }
  reset(): void { this.editingId.set(null); this.form.reset({ nome: '', descrizione: '', istruzioni: '', iban: '', ordine: 0, attivo: true }); }
  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    const payload = this.form.getRawValue();
    const id = this.editingId();
    const req = id ? this.http.put(`/api/admin/pagamenti/metodi/${id}`, payload) : this.http.post('/api/admin/pagamenti/metodi', payload);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.reset(); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }
  async remove(m: Metodo): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Elimina metodo', message: `Eliminare il metodo "${m.nome}"?`, confirmText: 'Elimina', tone: 'danger' });
    if (!ok) return;
    this.http.delete(`/api/admin/pagamenti/metodi/${m.id}`).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.') });
  }
}
