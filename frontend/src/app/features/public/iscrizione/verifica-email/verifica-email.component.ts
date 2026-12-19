import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IscrizioniApi } from '@core/api/iscrizioni.api';

@Component({
  selector: 'app-verifica-email',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './verifica-email.component.html',
  styleUrl: './verifica-email.component.scss',
})
export class VerificaEmailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(IscrizioniApi);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly success = signal('');
  readonly warning = signal('');

  ngOnInit(): void {
    const token = String(this.route.snapshot.queryParamMap.get('token') ?? '').trim();
    if (!token) { this.error.set('Token mancante.'); this.loading.set(false); return; }
    this.api.verifyEmail(token).subscribe({
      next: (res) => {
        this.success.set(res.message || 'Email verificata con successo.');
        if (res.parentSent === false && res.message?.includes('attesa del genitore')) {
          this.warning.set('Non è stato possibile inviare il link al genitore. Il capitano può riprovare.');
        }
        this.loading.set(false);
      },
      error: (err) => { this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Token non valido o scaduto.'); this.loading.set(false); },
    });
  }
}
