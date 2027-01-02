import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/services/auth.service';
import { APP_CONFIG } from '@core/config/app.config';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { FormFieldComponent } from '@shared/ui/form-field/form-field.component';
import {
  PASSWORD_MIN_LENGTH,
  matchFieldsValidator,
  passwordStrengthValidator,
} from '@shared/validators/password-strength.validator';
import { finalize } from 'rxjs';
import { AuthHeaderComponent } from '../../components/auth-header/auth-header.component';
import { extractAuthError } from '../../utils/auth-error.util';
import {
  confirmPasswordError,
  emailFieldError,
  passwordFieldError,
  textFieldError,
} from '../../utils/form-errors.util';

@Component({
  selector: 'app-registrati-capitano',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AlertComponent, AuthHeaderComponent, ButtonComponent, FormFieldComponent],
  templateUrl: './registrati-capitano.component.html',
  styleUrl: './registrati-capitano.component.scss',
})
export class RegistratiCapitanoComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  readonly passwordHint = `Almeno ${PASSWORD_MIN_LENGTH} caratteri.`;
  readonly maxGiocatoriPrevisti = APP_CONFIG.maxGiocatoriPrevisti;
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      nome: ['', [Validators.required, Validators.maxLength(100)]],
      cognome: ['', [Validators.required, Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(190)]],
      telefono: ['', [Validators.maxLength(30)]],
      data_nascita: [''],
      indirizzo: ['', [Validators.maxLength(255)]],
      nome_squadra: ['', [Validators.required, Validators.maxLength(80)]],
      colore_squadra: ['#1a3a5c', [Validators.required]],
      numero_giocatori_previsto: [8, [Validators.required, Validators.min(1), Validators.max(APP_CONFIG.maxGiocatoriPrevisti)]],
      accetta_regolamento: [false, [Validators.requiredTrue]],
      accetta_privacy: [false, [Validators.requiredTrue]],
      accetta_foto: [false],
      password: ['', [Validators.required, passwordStrengthValidator]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: matchFieldsValidator('password', 'confirmPassword') },
  );

  nomeError(): string | null { return textFieldError(this.form.controls.nome, 'Inserisci il nome.'); }
  cognomeError(): string | null { return textFieldError(this.form.controls.cognome, 'Inserisci il cognome.'); }
  emailError(): string | null { return emailFieldError(this.form.controls.email); }
  telefonoError(): string | null { return textFieldError(this.form.controls.telefono, 'Inserisci il numero di telefono.'); }
  nomeSquadraError(): string | null { return textFieldError(this.form.controls.nome_squadra, 'Inserisci il nome della squadra.'); }
  numeroGiocatoriError(): string | null {
    const c = this.form.controls.numero_giocatori_previsto;
    if (!c.touched && !c.dirty) return null;
    if (c.hasError('required') || c.hasError('min') || c.hasError('max')) return `Inserisci un numero tra 1 e ${this.maxGiocatoriPrevisti}.`;
    return null;
  }
  passwordError(): string | null { return passwordFieldError(this.form.controls.password); }
  confirmPasswordError(): string | null { return confirmPasswordError(this.form, 'confirmPassword'); }

  togglePassword(): void { this.showPassword.update((visible) => !visible); }
  toggleConfirmPassword(): void { this.showConfirmPassword.update((visible) => !visible); }

  submit(): void {
    if (this.submitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorMessage.set('Controlla i campi evidenziati. Per proseguire servono anche i consensi obbligatori.');
      return;
    }

    const raw = this.form.getRawValue();
    const telefono = raw.telefono.trim();
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.auth.registerCaptain({
      nome: raw.nome.trim(),
      cognome: raw.cognome.trim(),
      email: raw.email.trim().toLowerCase(),
      telefono: telefono || undefined,
      data_nascita: raw.data_nascita || undefined,
      indirizzo: raw.indirizzo.trim() || undefined,
      nome_squadra: raw.nome_squadra.trim(),
      colore_squadra: raw.colore_squadra,
      numero_giocatori_previsto: Number(raw.numero_giocatori_previsto),
      accetta_regolamento: raw.accetta_regolamento,
      accetta_privacy: raw.accetta_privacy,
      accetta_foto: raw.accetta_foto,
      password: raw.password,
    }).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => {
        this.successMessage.set(
          "Registrazione completata. Controlla la tua email e conferma l'indirizzo per attivare l'account. Dopo l'accesso potrai aggiungere i giocatori dalla dashboard capitano.",
        );
        this.form.reset({
          nome: '', cognome: '', email: '', telefono: '', data_nascita: '', indirizzo: '',
          nome_squadra: '', colore_squadra: '#1a3a5c', numero_giocatori_previsto: 8,
          accetta_regolamento: false, accetta_privacy: false, accetta_foto: false,
          password: '', confirmPassword: '',
        });
      },
      error: (err) => {
        this.errorMessage.set(extractAuthError(err, 'Impossibile completare la registrazione. Riprova.'));
      },
    });
  }
}
