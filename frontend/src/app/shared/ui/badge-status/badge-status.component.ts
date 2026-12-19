import { Component, computed, input } from '@angular/core';

export type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'live';

@Component({
  selector: 'app-badge-status',
  standalone: true,
  templateUrl: './badge-status.component.html',
  styleUrl: './badge-status.component.scss',
})
export class BadgeStatusComponent {
  readonly label = input.required<string>();
  readonly variant = input<BadgeVariant>('neutral');

  readonly cssClass = computed(() => `tb-badge tb-badge--${this.variant()}`);
}
