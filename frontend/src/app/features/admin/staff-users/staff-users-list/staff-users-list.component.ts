import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';

interface Assignment { area: string; ruolo: string; station_name: string | null; }
interface StaffRow { id: number; username: string; nome: string | null; cognome: string | null; email: string | null; attivo: boolean; is_super_admin: boolean; assegnazioni: Assignment[]; }

@Component({
  selector: 'app-staff-users-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './staff-users-list.component.html',
  styleUrl: './staff-users-list.component.scss',
})
export class StaffUsersListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly rows = signal<StaffRow[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly showCreate = signal(false);
  readonly editingRoleId = signal<number | null>(null);
  readonly roleSaving = signal(false);

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    nome: [''],
    cognome: [''],
    email: [''],
    password: ['', [Validators.required, Validators.minLength(10)]],
    area: [''],
    ruolo: [''],
  });

  readonly roleForm = this.fb.nonNullable.group({
    area: ['', [Validators.required]],
    ruolo: ['', [Validators.required]],
  });

  readonly rolesByArea: Record<string, string[]> = {
    torneo: ['amministratore', 'segreteria'],
    partite: ['amministratore', 'gestore', 'telecronista'],
    pos: ['amministratore', 'operatore'],
    archivio: ['amministratore', 'editor', 'uploader'],
  };

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ staff: StaffRow[] }>('/api/admin/staff').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.staff ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare lo staff.'),
    });
  }
  toggleCreate(): void { this.showCreate.update(v => !v); }

  toggleRoleEdit(row: StaffRow): void {
    if (row.is_super_admin) return;
    if (this.editingRoleId() === row.id) { this.editingRoleId.set(null); return; }
    const first = row.assegnazioni?.[0];
    this.roleForm.reset({ area: first?.area ?? '', ruolo: first?.ruolo ?? '' });
    this.editingRoleId.set(row.id);
    this.error.set(''); this.success.set('');
  }

  availableRoles(): string[] {
    const area = this.roleForm.controls.area.value;
    return area ? (this.rolesByArea[area] ?? []) : [];
  }

  onRoleAreaChange(): void {
    const area = this.roleForm.controls.area.value;
    const current = this.roleForm.controls.ruolo.value;
    const allowed = this.rolesByArea[area] ?? [];
    if (!allowed.includes(current)) this.roleForm.controls.ruolo.setValue('');
  }

  saveRole(row: StaffRow): void {
    if (this.roleForm.invalid) { this.roleForm.markAllAsTouched(); this.error.set('Seleziona settore e ruolo.'); return; }
    const { area, ruolo } = this.roleForm.getRawValue();
    this.roleSaving.set(true); this.error.set(''); this.success.set('');
    this.http.put(`/api/admin/staff/${row.id}/assegnazioni/${encodeURIComponent(area)}`, { role: ruolo }).pipe(finalize(() => this.roleSaving.set(false))).subscribe({
      next: () => { this.success.set('Ruolo aggiornato.'); this.editingRoleId.set(null); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Aggiornamento ruolo non riuscito.'),
    });
  }

  async removeRole(row: StaffRow, area: string): Promise<void> {
    const ok = await this.confirmDialog.confirm({ title: 'Rimuovi ruolo', message: `Rimuovere il ruolo "${area}" per ${row.username}?`, confirmText: 'Rimuovi', tone: 'danger' });
    if (!ok) return;
    this.roleSaving.set(true); this.error.set(''); this.success.set('');
    this.http.delete(`/api/admin/staff/${row.id}/assegnazioni/${encodeURIComponent(area)}`).pipe(finalize(() => this.roleSaving.set(false))).subscribe({
      next: () => { this.success.set('Ruolo rimosso.'); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Rimozione ruolo non riuscita.'),
    });
  }
  create(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const password = this.form.controls.password;
      if (this.form.controls.username.hasError('required')) {
        this.error.set('Lo username è obbligatorio.');
      } else if (password.hasError('required')) {
        this.error.set('La password temporanea è obbligatoria.');
      } else if (password.hasError('minlength')) {
        this.error.set('La password deve avere almeno 10 caratteri.');
      } else {
        this.error.set('Controlla i campi evidenziati.');
      }
      return;
    }
    this.saving.set(true); this.error.set(''); this.success.set('');
    const payload = this.form.getRawValue();
    this.http.post<{ emailSent?: boolean }>('/api/admin/staff', payload).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (r) => {
        this.form.reset({ username: '', nome: '', cognome: '', email: '', password: '', area: '', ruolo: '' });
        this.showCreate.set(false);
        this.success.set(r?.emailSent ? 'Utente creato. Credenziali inviate via email.' : 'Utente creato (nessuna email inviata: indirizzo mancante).');
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Creazione non riuscita.'),
    });
  }
  toggleActive(row: StaffRow): void {
    if (row.is_super_admin) return;
    this.http.patch(`/api/admin/staff/${row.id}`, { attivo: !row.attivo }).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Aggiornamento non riuscito.') });
  }

  async remove(row: StaffRow): Promise<void> {
    if (row.is_super_admin) return;
    const label = row.username || `${row.nome ?? ''} ${row.cognome ?? ''}`.trim() || `#${row.id}`;
    const ok = await this.confirmDialog.confirm({
      title: 'Elimina account',
      message: `Eliminare definitivamente l'account "${label}"?\n\nQuesta azione è irreversibile: l'account verrà rimosso e non potrà essere recuperato.`,
      confirmText: 'Elimina account',
      tone: 'danger',
    });
    if (!ok) return;
    this.http.delete(`/api/admin/staff/${row.id}`).subscribe({
      next: () => { this.success.set('Account eliminato definitivamente.'); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.'),
    });
  }
  roleLabels(row: StaffRow): string {
    if (row.is_super_admin) return 'Super Admin';
    if (!row.assegnazioni?.length) return 'Nessun ruolo';
    return row.assegnazioni.map(a => `${a.area}: ${a.ruolo}`).join(' · ');
  }
}
