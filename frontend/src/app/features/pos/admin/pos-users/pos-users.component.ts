import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

interface User { id: number; username: string; nome: string | null; cognome: string | null; attivo: boolean; ruolo: string; station_name: string | null; }

@Component({
  selector: 'app-pos-users',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './pos-users.component.html',
  styleUrl: './pos-users.component.scss',
})
export class PosUsersComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  readonly rows = signal<User[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    nome: [''],
    cognome: [''],
    password: ['', [Validators.required, Validators.minLength(10)]],
    role: ['operatore', Validators.required],
    station_name: [''],
  });

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true);
    this.http.get<{ users: User[] }>('/api/pos/users').pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => { this.rows.set(r.users ?? []); this.error.set(''); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare gli utenti POS.'),
    });
  }
  create(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    this.http.post('/api/pos/users', this.form.getRawValue()).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.form.reset({ username: '', nome: '', cognome: '', password: '', role: 'operatore', station_name: '' }); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Creazione non riuscita.'),
    });
  }
  toggle(u: User): void {
    this.http.patch(`/api/pos/users/${u.id}`, { attivo: !u.attivo }).subscribe({ next: () => this.load(), error: (err) => this.error.set(err?.error?.message ?? 'Aggiornamento non riuscito.') });
  }
}
