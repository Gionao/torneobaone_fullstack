import { Component, computed, input } from '@angular/core';
import { SpinnerComponent } from '../spinner/spinner.component';

@Component({
  selector: 'app-button',
  standalone: true,
  imports: [SpinnerComponent],
  templateUrl: './button.component.html',
  styleUrl: './button.component.scss',
})
export class ButtonComponent {
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly variant = input<'primary' | 'secondary' | 'quiet' | 'danger'>('primary');
  readonly size = input<'default' | 'small' | 'large'>('default');
  readonly full = input(false);
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly loadingLabel = input('Invio in corso');

  readonly cssClass = computed(() => {
    const classes = ['tb-button'];
    if (this.variant() !== 'primary') classes.push(`tb-button--${this.variant()}`);
    if (this.size() !== 'default') classes.push(`tb-button--${this.size()}`);
    if (this.full()) classes.push('tb-button--full');
    return classes.join(' ');
  });
}
