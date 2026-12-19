import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IscrizioniApi } from '@core/api/iscrizioni.api';

@Component({
  selector: 'app-giocatore',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './giocatore.component.html',
  styleUrl: './giocatore.component.scss',
})
export class GiocatoreComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(IscrizioniApi);

  readonly token = signal('');
  readonly teamName = signal('');
  readonly loading = signal(true);
  readonly inviteReady = signal(false);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly isMinor = signal(false);

  readonly form = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.maxLength(100)]],
    cognome: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(190)]],
    telefono: ['', [Validators.required, Validators.maxLength(30)]],
    data_nascita: ['', [Validators.required]],
    indirizzo: ['', [Validators.required, Validators.maxLength(255)]],
    genitore_nome: [''],
    genitore_cognome: [''],
    genitore_email: [''],
    accetta_privacy: [false, [Validators.requiredTrue]],
    accetta_regolamento: [false, [Validators.requiredTrue]],
    accetta_foto: [false],
  });

  ngOnInit(): void {
    const token = String(this.route.snapshot.queryParamMap.get('token') ?? '').trim();
    this.token.set(token);
    if (!token) {
      this.loading.set(false);
      this.error.set('Link non valido o mancante. Controlla di aver aperto il link ricevuto dal capitano.');
      return;
    }
    this.form.controls.data_nascita.valueChanges.subscribe(() => this.updateMinor());
    this.api.getInvite(token).subscribe({
      next: (res) => {
        const g = res.giocatore;
        this.teamName.set(g.nome_squadra || '');
        this.form.patchValue({
          nome: g.nome || '',
          cognome: g.cognome || '',
          email: g.email || '',
        });
        this.inviteReady.set(true);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Link non valido o scaduto.');
      },
    });
  }

  private updateMinor(): void {
    const value = this.form.controls.data_nascita.value;
    if (!value) { this.isMinor.set(false); return; }
    const birth = new Date(value + 'T00:00:00');
    const start = new Date();
    let age = start.getFullYear() - birth.getFullYear();
    if (start.getMonth() < birth.getMonth() || (start.getMonth() === birth.getMonth() && start.getDate() < birth.getDate())) age--;
    const minor = age < 18;
    this.isMinor.set(minor);
    for (const c of [this.form.controls.genitore_nome, this.form.controls.genitore_cognome, this.form.controls.genitore_email]) {
      c.setValidators(minor ? [Validators.required] : []);
      c.updateValueAndValidity({ emitEvent: false });
    }
  }

  submit(): void {
    this.updateMinor();
    if (this.form.invalid || !this.token()) {
      this.form.markAllAsTouched();
      if (!this.error()) this.error.set('Controlla i campi evidenziati.');
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    const v = this.form.getRawValue();
    this.api.submitPlayer({ ...v, token: this.token() }).subscribe({
      next: (res) => { this.success.set(res.message || 'Dati salvati.'); this.submitting.set(false); },
      error: (err) => { this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Invio non riuscito. Riprova.'); this.submitting.set(false); },
    });
  }

  invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }
}
