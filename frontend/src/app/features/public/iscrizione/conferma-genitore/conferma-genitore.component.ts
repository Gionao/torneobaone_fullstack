import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IscrizioniApi } from '@core/api/iscrizioni.api';

@Component({
  selector: 'app-conferma-genitore',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './conferma-genitore.component.html',
  styleUrl: './conferma-genitore.component.scss',
})
export class ConfermaGenitoreComponent {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(IscrizioniApi);

  readonly token = signal(String(this.route.snapshot.queryParamMap.get('token') ?? '').trim());
  readonly submitting = signal(false);
  readonly error = signal(this.token() ? '' : 'Il link non è valido o è scaduto. Chiedi al capitano di inviarne uno nuovo.');
  readonly success = signal('');
  readonly form = this.fb.nonNullable.group({
    accetta_privacy: [false, [Validators.requiredTrue]],
    accetta_regolamento: [false, [Validators.requiredTrue]],
    accetta_foto: [false],
  });

  submit(): void {
    if (this.form.invalid || !this.token()) { this.form.markAllAsTouched(); this.error.set('Per confermare devi accettare privacy e regolamento.'); return; }
    this.submitting.set(true); this.error.set('');
    this.api.parentConsent(this.token(), this.form.getRawValue()).subscribe({
      next: (res) => { this.success.set(res.message || 'Iscrizione del minorenne confermata. Grazie.'); this.submitting.set(false); },
      error: (err) => { this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Il link non è valido o è scaduto.'); this.submitting.set(false); },
    });
  }
}
