import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { extractAuthError } from './auth-error.util';
import {
  confirmPasswordError,
  emailFieldError,
  passwordFieldError,
  textFieldError,
} from './form-errors.util';

function httpError(status: number, error: unknown): HttpErrorResponse {
  return new HttpErrorResponse({ status, error });
}

describe('extractAuthError', () => {
  it('gestisce errori di rete, rate limit e credenziali', () => {
    expect(extractAuthError(httpError(0, null))).toContain('Impossibile contattare il server');
    expect(extractAuthError(httpError(429, null))).toContain('Troppi tentativi');
    expect(extractAuthError(httpError(401, null))).toContain('Credenziali non valide');
  });

  it('usa il messaggio API solo per errori client non vuoti', () => {
    expect(extractAuthError(httpError(400, { error: { message: 'Link scaduto' } }))).toBe('Link scaduto');
    expect(extractAuthError(httpError(400, { message: 'Email non valida' }))).toBe('Email non valida');
    expect(extractAuthError(httpError(400, { error: { message: '   ' } }), 'Fallback')).toBe('Fallback');
    expect(extractAuthError(httpError(500, { error: { message: 'Dettaglio interno' } }), 'Fallback')).toBe('Fallback');
    expect(extractAuthError(new Error('boom'), 'Fallback')).toBe('Fallback');
  });
});

describe('errori dei campi auth', () => {
  it('mostra gli errori solo dopo interazione e distingue i casi', () => {
    const control = new FormControl('', [Validators.required, Validators.email]);
    expect(emailFieldError(control)).toBeNull();
    control.markAsTouched();
    expect(emailFieldError(control)).toBe('Inserisci il tuo indirizzo email.');
    control.setValue('non-valida');
    expect(emailFieldError(control)).toBe('Inserisci un indirizzo email valido.');
  });

  it('segnala lunghezza massima e password troppo corta', () => {
    const text = new FormControl('x'.repeat(101), [Validators.maxLength(100)]);
    text.markAsTouched();
    expect(textFieldError(text, 'Inserisci il nome.')).toBe('Il valore è troppo lungo.');

    const password = new FormControl('corta', [Validators.required]);
    password.markAsTouched();
    expect(passwordFieldError(password)).toBeNull();

    const minLength = new FormControl('corta', [() => ({ passwordMinLength: true })]);
    minLength.markAsTouched();
    expect(passwordFieldError(minLength)).toContain('almeno 10 caratteri');

    const maxLength = new FormControl('x', [() => ({ passwordMaxLength: true })]);
    maxLength.markAsTouched();
    expect(passwordFieldError(maxLength)).toContain('non può superare 128 caratteri');
  });

  it('segnala la conferma password mancante o non coincidente', () => {
    const group = new FormGroup({
      password: new FormControl('password-lunga'),
      confirmPassword: new FormControl('', [Validators.required]),
    });
    expect(confirmPasswordError(group, 'confirmPassword')).toBeNull();

    group.controls.confirmPassword.markAsTouched();
    expect(confirmPasswordError(group, 'confirmPassword')).toBe('Conferma la password.');

    group.controls.confirmPassword.setValue('diversa');
    group.setErrors({ fieldsMismatch: true });
    expect(confirmPasswordError(group, 'confirmPassword')).toBe('Le password non coincidono.');
  });
});
