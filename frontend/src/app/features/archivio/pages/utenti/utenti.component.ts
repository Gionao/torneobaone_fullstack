import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ArchivioApi } from '../../data/archivio.api';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface StaffRow {
  id: number;
  username: string | null;
  nome: string | null;
  cognome: string | null;
  email: string | null;
  attivo: boolean;
  is_super_admin: boolean;
  ruolo: string | null;
  station_name: string | null;
  assegnazione_attiva: boolean | null;
  _selectedRole?: string;
}

@Component({
  selector: 'app-archivio-utenti',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './utenti.component.html',
  styleUrl: './utenti.component.scss',
})
export class UtentiComponent implements OnInit {
  private readonly api = inject(ArchivioApi);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly staff = signal<StaffRow[]>([]);
  readonly ruoli = signal<string[]>([]);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.api.listArchivioUtenti().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => {
        const ruoli = r.ruoli ?? [];
        this.ruoli.set(ruoli);
        this.staff.set((r.staff ?? []).map((s: StaffRow) => ({ ...s, _selectedRole: s.ruolo ?? ruoli[0] ?? '' })));
        this.error.set('');
      },
      error: (err) => this.error.set(err?.error?.message ?? 'Impossibile caricare gli utenti.'),
    });
  }

  displayName(s: StaffRow): string {
    const name = [s.cognome, s.nome].filter(Boolean).join(' ').trim();
    return name || s.username || `#${s.id}`;
  }

  assign(s: StaffRow): void {
    const role = s._selectedRole;
    if (!role) return;
    this.api.assignArchivioRuolo(s.id, role).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'Assegnazione non riuscita.'),
    });
  }

  async revoke(s: StaffRow): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Rimuovi accesso',
      message: `Rimuovere l'accesso archivio per ${this.displayName(s)}?`,
      confirmText: 'Rimuovi accesso',
      tone: 'danger',
    });
    if (!ok) return;
    this.api.revokeArchivioRuolo(s.id).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'Rimozione non riuscita.'),
    });
  }
}
