import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'datait', standalone: true })
export class DataItPipe implements PipeTransform {
  transform(value: unknown): string { return String(value ?? ''); }
}
