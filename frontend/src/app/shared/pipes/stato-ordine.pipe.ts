import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'statoordine', standalone: true })
export class StatoOrdinePipe implements PipeTransform {
  transform(value: unknown): string { return String(value ?? ''); }
}
