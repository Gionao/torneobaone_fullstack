import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AreaRedirectService } from '@core/auth/services/area-redirect.service';
import { AuthService } from '@core/auth/services/auth.service';
import { SessionStore } from '@core/auth/services/session.store';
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
  passwordFieldError,
  textFieldError,
} from '../../utils/form-errors.util';

@Component({
  selector: 'app-cambia-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AlertComponent, AuthHeaderComponent, ButtonComponent, FormFieldComponent],
  templateUrl: './cambia-password.component.html',
  styleUrl: './cambia-password.component.scss',
})
export class CambiaPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly session = inject(SessionStore);
  private readonly areaRedirect = inject(AreaRedirectService);

  readonly passwordHint = `Almeno ${PASSWORD_MIN_LENGTH} caratteri.`;
  readonly mustChangePassword = this.session.mustChangePassword;
  readonly landingRoute = computed(() => this.areaRedirect.landingRoute(this.session.principal()));
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly showCurrentPassword = signal(false);
  readonly showNewPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required, Validators.maxLength(128)]],
      newPassword: ['', [Validators.required, passwordStrengthValidator]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: matchFieldsValidator('newPassword', 'confirmPassword') },
  );

  currentPasswordError(): string | null {
    return textFieldError(this.form.controls.currentPassword, 'Inserisci la password attuale.');
  }

  newPasswordError(): string | null {
    return passwordFieldError(this.form.controls.newPassword, 'Inserisci la nuova password.');
  }

  confirmPasswordError(): string | null {
    return confirmPasswordError(this.form, 'confirmPassword', 'Conferma la nuova password.');
  }

  toggleCurrentPassword(): void {
    this.showCurrentPassword.update((visible) => !visible);
  }

  toggleNewPassword(): void {
    this.showNewPassword.update((visible) => !visible);
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword.update((visible) => !visible);
  }

  submit(): void {
    if (this.submitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword } = this.form.getRawValue();
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.auth.changePassword({ currentPassword, newPassword }).pipe(
      finalize(() => this.submitting.set(false)),
    ).subscribe({
      next: () => {
        this.successMessage.set('Password aggiornata correttamente. La sessione è stata rinnovata.');
        this.form.reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
      },
      error: (err) => {
        this.errorMessage.set(extractAuthError(err, 'Impossibile aggiornare la password. Riprova.'));
      },
    });
  }
}
