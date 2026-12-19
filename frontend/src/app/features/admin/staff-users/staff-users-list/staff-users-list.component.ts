import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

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
  readonly rows = signal<StaffRow[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly showCreate = signal(false);

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    nome: [''],
    cognome: [''],
    email: [''],
    password: ['', [Validators.required, Validators.minLength(10)]],
    area: [''],
    ruolo: [''],
  });

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ staff: StaffRow[] }>('/api/admin/staff').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.staff ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare lo staff.'),
    });
  }
  toggleCreate(): void { this.showCreate.update(v => !v); }
  create(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    this.http.post('/api/admin/staff', this.form.getRawValue()).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.form.reset({ username: '', nome: '', cognome: '', email: '', password: '', area: '', ruolo: '' }); this.showCreate.set(false); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Creazione non riuscita.'),
    });
  }
  toggleActive(row: StaffRow): void {
    if (row.is_super_admin) return;
    this.http.patch(`/api/admin/staff/${row.id}`, { attivo: !row.attivo }).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Aggiornamento non riuscito.') });
  }

  remove(row: StaffRow): void {
    if (row.is_super_admin) return;
    if (!confirm(`Eliminare/disattivare l'account di ${row.username}? L'accesso verrà revocato.`)) return;
    this.http.delete(`/api/admin/staff/${row.id}`).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Eliminazione non riuscita.') });
  }
  roleLabels(row: StaffRow): string {
    if (row.is_super_admin) return 'Super Admin';
    if (!row.assegnazioni?.length) return 'Nessun ruolo';
    return row.assegnazioni.map(a => `${a.area}: ${a.ruolo}`).join(' · ');
  }
}
