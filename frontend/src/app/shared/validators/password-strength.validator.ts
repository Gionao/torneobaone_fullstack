import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

/** Allineato allo schema backend (`z.string().min(10).max(128)`). */
export const passwordStrengthValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = typeof control.value === 'string' ? control.value : '';
  if (!value) return null;
  if (value.length < PASSWORD_MIN_LENGTH) {
    return { passwordMinLength: { requiredLength: PASSWORD_MIN_LENGTH, actualLength: value.length } };
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    return { passwordMaxLength: { maxLength: PASSWORD_MAX_LENGTH, actualLength: value.length } };
  }
  return null;
};

export function matchFieldsValidator(sourceKey: string, targetKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const source = group.get(sourceKey)?.value;
    const target = group.get(targetKey)?.value;
    if (!source || !target) return null;
    return source === target ? null : { fieldsMismatch: true };
  };
}
