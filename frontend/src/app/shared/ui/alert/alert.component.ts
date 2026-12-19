import { Component, computed, input } from '@angular/core';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

@Component({
  selector: 'app-alert',
  standalone: true,
  templateUrl: './alert.component.html',
  styleUrl: './alert.component.scss',
})
export class AlertComponent {
  readonly variant = input<AlertVariant>('info');
  readonly title = input<string | null>(null);

  readonly role = computed(() => (this.variant() === 'error' || this.variant() === 'warning' ? 'alert' : 'status'));
  readonly cssClass = computed(() => `tb-alert tb-alert--${this.variant()}`);
}
