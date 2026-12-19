import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'statosquadra', standalone: true })
export class StatoSquadraPipe implements PipeTransform {
  transform(value: unknown): string { return String(value ?? ''); }
}
