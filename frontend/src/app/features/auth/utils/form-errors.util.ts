import { AbstractControl, FormGroup } from '@angular/forms';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@shared/validators/password-strength.validator';

function isVisible(control: AbstractControl | null): control is AbstractControl {
  return !!control && control.invalid && (control.touched || control.dirty);
}

export function textFieldError(
  control: AbstractControl | null,
  requiredMessage: string,
  fallback = 'Valore non valido.',
): string | null {
  if (!isVisible(control)) return null;
  if (control.hasError('required')) return requiredMessage;
  if (control.hasError('maxlength')) return 'Il valore è troppo lungo.';
  return fallback;
}

export function emailFieldError(
  control: AbstractControl | null,
  requiredMessage = 'Inserisci il tuo indirizzo email.',
): string | null {
  if (!isVisible(control)) return null;
  if (control.hasError('required')) return requiredMessage;
  if (control.hasError('email')) return 'Inserisci un indirizzo email valido.';
  if (control.hasError('maxlength')) return "L'indirizzo email è troppo lungo.";
  return 'Valore non valido.';
}

export function passwordFieldError(
  control: AbstractControl | null,
  requiredMessage = 'Inserisci una password.',
): string | null {
  if (!isVisible(control)) return null;
  if (control.hasError('required')) return requiredMessage;
  if (control.hasError('passwordMinLength')) {
    return `La password deve contenere almeno ${PASSWORD_MIN_LENGTH} caratteri.`;
  }
  if (control.hasError('passwordMaxLength')) {
    return `La password non può superare ${PASSWORD_MAX_LENGTH} caratteri.`;
  }
  return 'Valore non valido.';
}

export function confirmPasswordError(
  group: FormGroup,
  controlName: string,
  requiredMessage = 'Conferma la password.',
): string | null {
  const control = group.get(controlName);
  if (!control || (!control.touched && !control.dirty)) return null;
  if (control.hasError('required')) return requiredMessage;
  if (group.hasError('fieldsMismatch')) return 'Le password non coincidono.';
  return control.invalid ? 'Valore non valido.' : null;
}
