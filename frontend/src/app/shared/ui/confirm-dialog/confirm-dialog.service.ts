import { Injectable, signal } from '@angular/core';

export interface ConfirmDialogOptions {
  message: string;
  title?: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'default' | 'danger';
}

interface ConfirmDialogState extends Required<Omit<ConfirmDialogOptions, 'tone'>> {
  tone: 'default' | 'danger';
  resolve: (value: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  readonly state = signal<ConfirmDialogState | null>(null);

  confirm(options: string | ConfirmDialogOptions): Promise<boolean> {
    const opts = typeof options === 'string' ? { message: options } : options;
    return new Promise<boolean>((resolve) => {
      this.state.set({
        title: opts.title ?? 'Conferma azione',
        message: opts.message,
        confirmText: opts.confirmText ?? 'Conferma',
        cancelText: opts.cancelText ?? 'Annulla',
        tone: opts.tone ?? 'default',
        resolve,
      });
    });
  }

  accept(): void {
    const s = this.state();
    if (!s) return;
    this.state.set(null);
    s.resolve(true);
  }

  cancel(): void {
    const s = this.state();
    if (!s) return;
    this.state.set(null);
    s.resolve(false);
  }
}
