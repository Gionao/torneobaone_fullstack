import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/services/auth.service';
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
import { confirmPasswordError, passwordFieldError } from '../../utils/form-errors.util';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AlertComponent, AuthHeaderComponent, ButtonComponent, FormFieldComponent],
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.scss',
})
export class ResetPasswordComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  readonly passwordHint = `Almeno ${PASSWORD_MIN_LENGTH} caratteri.`;
  readonly token = signal<string | null>(null);
  readonly hasValidToken = computed(() => {
    const value = this.token();
    return !!value && value.length >= 20 && value.length <= 255;
  });
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      password: ['', [Validators.required, passwordStrengthValidator]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: matchFieldsValidator('password', 'confirmPassword') },
  );

  ngOnInit(): void {
    this.token.set(this.route.snapshot.queryParamMap.get('token')?.trim() ?? null);
  }

  passwordError(): string | null {
    return passwordFieldError(this.form.controls.password);
  }

  confirmPasswordError(): string | null {
    return confirmPasswordError(this.form, 'confirmPassword');
  }

  togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword.update((visible) => !visible);
  }

  submit(): void {
    if (this.submitting()) return;
    const token = this.token();
    if (!token || !this.hasValidToken()) {
      this.errorMessage.set('Link non valido o scaduto. Richiedi una nuova email di reset.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { password } = this.form.getRawValue();
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.auth.resetPassword({ token, password }).pipe(
      finalize(() => this.submitting.set(false)),
    ).subscribe({
      next: () => {
        this.successMessage.set('Password reimpostata correttamente. Ora puoi accedere con la nuova password.');
        this.form.reset({ password: '', confirmPassword: '' });
      },
      error: (err) => {
        this.errorMessage.set(extractAuthError(err, 'Link non valido o scaduto. Richiedi un nuovo reset.'));
      },
    });
  }
}
