import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AreaRedirectService } from '@core/auth/services/area-redirect.service';
import { AuthService } from '@core/auth/services/auth.service';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { FormFieldComponent } from '@shared/ui/form-field/form-field.component';
import { finalize } from 'rxjs';
import { extractAuthError } from '../../utils/auth-error.util';

@Component({
  selector: 'app-login-form',
  standalone: true,
  imports: [ReactiveFormsModule, AlertComponent, ButtonComponent, FormFieldComponent],
  templateUrl: './login-form.component.html',
  styleUrl: './login-form.component.scss',
})
export class LoginFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly areaRedirect = inject(AreaRedirectService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    identifier: ['', [Validators.required, Validators.maxLength(190)]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
  });

  togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  fieldError(controlName: 'identifier' | 'password'): string | null {
    const control = this.form.controls[controlName];
    if (!control.invalid || (!control.touched && !control.dirty)) return null;
    if (control.hasError('required')) {
      return controlName === 'identifier'
        ? 'Inserisci email o username.'
        : 'Inserisci la password.';
    }
    return 'Valore non valido.';
  }

  submit(): void {
    if (this.submitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { identifier, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.errorMessage.set(null);

    this.auth.login({ identifier: identifier.trim(), password }).pipe(
      finalize(() => this.submitting.set(false)),
    ).subscribe({
      next: (session) => {
        const returnUrl = this.safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
        if (returnUrl) {
          void this.router.navigateByUrl(returnUrl);
          return;
        }
        void this.router.navigate([this.areaRedirect.landingRoute(session.principal)]);
      },
      error: (err) => {
        this.errorMessage.set(extractAuthError(err, 'Credenziali non valide.'));
      },
    });
  }

  private safeReturnUrl(value: string | null): string | null {
    if (!value) return null;
    if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/auth/')) {
      return null;
    }
    return value;
  }
}
