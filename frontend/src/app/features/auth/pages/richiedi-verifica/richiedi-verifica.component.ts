import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/services/auth.service';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { FormFieldComponent } from '@shared/ui/form-field/form-field.component';
import { finalize } from 'rxjs';
import { AuthHeaderComponent } from '../../components/auth-header/auth-header.component';
import { extractAuthError } from '../../utils/auth-error.util';
import { emailFieldError } from '../../utils/form-errors.util';

@Component({
  selector: 'app-richiedi-verifica',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AlertComponent, AuthHeaderComponent, ButtonComponent, FormFieldComponent],
  templateUrl: './richiedi-verifica.component.html',
  styleUrl: './richiedi-verifica.component.scss',
})
export class RichiediVerificaComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: [
      this.route.snapshot.queryParamMap.get('email') ?? '',
      [Validators.required, Validators.email, Validators.maxLength(190)],
    ],
  });

  fieldError(): string | null {
    return emailFieldError(this.form.controls.email);
  }

  submit(): void {
    if (this.submitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const email = this.form.controls.email.value.trim();
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.auth.resendVerification(email).pipe(
      finalize(() => this.submitting.set(false)),
    ).subscribe({
      next: () => {
        this.successMessage.set(
          "Se l'indirizzo è registrato e l'email non è ancora verificata, riceverai un nuovo link di verifica.",
        );
      },
      error: (err) => {
        this.errorMessage.set(extractAuthError(err, 'Impossibile inviare la richiesta. Riprova.'));
      },
    });
  }
}
