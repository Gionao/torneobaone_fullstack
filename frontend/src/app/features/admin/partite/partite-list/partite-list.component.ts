import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthorizationService } from '@core/auth/services/authorization.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Row {
  id: number; data_ora: string | null; campo: string | null;
  casa_nome: string; ospite_nome: string; fase_nome: string;
  gol_casa: number | null; gol_osp: number | null; giocata: boolean;
  casa_stato_approvazione?: string | null; osp_stato_approvazione?: string | null;
  casa_autorizzata?: boolean | null; osp_autorizzata?: boolean | null;
}

@Component({
  selector: 'app-partite-list',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe],
  templateUrl: './partite-list.component.html',
  styleUrl: './partite-list.component.scss',
})
export class PartiteListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly authz = inject(AuthorizationService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly rows = signal<Row[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly canManage = this.authz.hasCapability('partite.manage');
  readonly canDelete = this.authz.hasCapability('partite.delete');
  readonly canRisultato = this.authz.hasAnyCapability(['partite.manage', 'partite.risultato']);
  readonly canEventi = this.authz.hasAnyCapability(['partite.manage', 'partite.eventi']);
  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ partite: Row[] }>('/api/admin/partite').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.partite ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare le partite.'),
    });
  }
  async remove(row: Row): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Elimina partita', message: `Eliminare la partita ${row.casa_nome} vs ${row.ospite_nome}?`, confirmText: 'Elimina', tone: 'danger' });
    if (!ok) return;
    this.http.delete(`/api/admin/partite/${row.id}`).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.') });
  }

  teamPlayable(stato: string | null | undefined): boolean {
    return stato === 'approvata';
  }
  teamStatusLabel(stato: string | null | undefined): string {
    return ({ in_attesa: 'In attesa', approvata: 'Approvata', respinta: 'Respinta', sospesa: 'Sospesa', non_conforme: 'Non conforme', esclusa: 'Esclusa' } as Record<string, string>)[stato ?? ''] ?? (stato || 'Sconosciuto');
  }
}
