import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminSquadra, SquadreApi } from '@core/api/squadre.api';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-squadre-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './squadre-list.component.html',
  styleUrl: './squadre-list.component.scss',
})
export class SquadreListComponent implements OnInit {
  private readonly api = inject(SquadreApi);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly rows = signal<AdminSquadra[]>([]);
  readonly loading = signal(false);
  readonly busy = signal<number | null>(null);
  readonly error = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.list().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: result => { this.rows.set(result.squadre ?? []); this.error.set(''); },
      error: err => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare le squadre.'),
    });
  }

  async review(team: AdminSquadra, approve: boolean): Promise<void> {
    const verb = approve ? 'approvare' : 'respingere';
    if (this.busy() !== null) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Conferma azione',
      message: `Vuoi ${verb} la richiesta di ${team.nome}?`,
      confirmText: approve ? 'Approva' : 'Respingi',
      tone: approve ? 'default' : 'danger',
    });
    if (!ok) return;
    this.busy.set(team.id);
    this.error.set('');
    this.api.setAuthorization(team.id, approve).pipe(finalize(() => this.busy.set(null))).subscribe({
      next: () => this.load(),
      error: err => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile aggiornare la richiesta.'),
    });
  }

  statusLabel(status: string): string {
    return ({
      in_attesa: 'In attesa',
      approvata: 'Approvata',
      respinta: 'Respinta',
      sospesa: 'Sospesa',
      non_conforme: 'Non conforme',
      esclusa: 'Esclusa',
    } as Record<string, string>)[status] ?? status;
  }

  paymentLabel(status: string | null | undefined): string {
    return ({ non_pagato: 'Non pagato', parziale: 'Parziale', pagato: 'Pagato' } as Record<string, string>)[status ?? ''] ?? (status || '-');
  }

  complianceLabel(team: AdminSquadra): string {
    const checks = [team.check_giocatori_ok, team.check_pagamento_ok, team.check_documenti_minori_ok];
    if (checks.every((v) => v === true)) return 'Verificata';
    if (checks.some((v) => v === false)) return 'Problemi';
    if (checks.some((v) => v === null || v === undefined)) return 'Da verificare';
    return 'Da verificare';
  }

  complianceClass(team: AdminSquadra): string {
    const checks = [team.check_giocatori_ok, team.check_pagamento_ok, team.check_documenti_minori_ok];
    if (checks.every((v) => v === true)) return 'complete';
    if (checks.some((v) => v === false)) return 'cancelled';
    return 'pending';
  }
}
