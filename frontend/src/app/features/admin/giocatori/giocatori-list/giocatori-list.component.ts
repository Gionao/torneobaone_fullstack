import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Row { id: number; nome: string; cognome: string; email: string | null; ruolo: string; is_portiere?: boolean; numero_maglia: number | null; stato_iscrizione: string; nome_squadra: string; id_squadra: number; account_accesso_abilitato?: boolean; account_has_password?: boolean; giocatore_email_verificata_at?: string | null; }

@Component({
  selector: 'app-giocatori-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './giocatori-list.component.html',
  styleUrl: './giocatori-list.component.scss',
})
export class GiocatoriListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly rows = signal<Row[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly q = signal('');

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    let params = new HttpParams();
    if (this.q().trim()) params = params.set('q', this.q().trim());
    this.http.get<{ giocatori: Row[] }>('/api/admin/giocatori', { params }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.giocatori ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare i giocatori.'),
    });
  }
  async remove(row: Row): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Elimina giocatore', message: `Eliminare ${row.nome} ${row.cognome}?`, confirmText: 'Elimina', tone: 'danger' });
    if (!ok) return;
    this.http.delete(`/api/admin/giocatori/${row.id}`).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.'),
    });
  }
  statusLabel(s: string): string {
    return ({ invitato: 'Invitato', email_da_verificare: 'Email da verificare', in_attesa_genitore: 'Attesa genitore', completo: 'Completo', annullato: 'Annullato' } as Record<string, string>)[s] ?? s;
  }

  accountLabel(r: Row): string {
    if (r.account_accesso_abilitato && r.account_has_password) return 'Attivo';
    if (r.account_has_password && !r.account_accesso_abilitato) return 'Disabilitato';
    return 'Non attivo';
  }

  async sendActivation(r: Row): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Invia attivazione', message: `Inviare il link di attivazione a ${r.nome} ${r.cognome}?`, confirmText: 'Invia' });
    if (!ok) return;
    this.http.post(`/api/admin/giocatori/${r.id}/account/attivazione`, {}).subscribe({
      next: () => { this.error.set(''); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Operazione non riuscita.'),
    });
  }

  async disableAccount(r: Row): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Disabilita account', message: `Disabilitare l'accesso di ${r.nome} ${r.cognome}?`, confirmText: 'Disabilita', tone: 'danger' });
    if (!ok) return;
    this.http.post(`/api/admin/giocatori/${r.id}/account/disabilita`, {}).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Operazione non riuscita.'),
    });
  }

  async enableAccount(r: Row): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Riabilita account', message: `Riabilitare l'accesso di ${r.nome} ${r.cognome}?`, confirmText: 'Riabilita' });
    if (!ok) return;
    this.http.post(`/api/admin/giocatori/${r.id}/account/riabilita`, {}).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Operazione non riuscita.'),
    });
  }

  async sendReset(r: Row): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Reset password', message: `Inviare il link reset password a ${r.nome} ${r.cognome}?`, confirmText: 'Invia' });
    if (!ok) return;
    this.http.post(`/api/admin/giocatori/${r.id}/account/reset-password`, {}).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Operazione non riuscita.'),
    });
  }
}
