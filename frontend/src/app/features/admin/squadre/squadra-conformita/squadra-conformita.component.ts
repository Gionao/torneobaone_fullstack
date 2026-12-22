import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { SaveTeamCompliancePayload, SquadreApi, TeamComplianceResponse } from '@core/api/squadre.api';

type ApprovalStatus = SaveTeamCompliancePayload['stato_approvazione'];

@Component({
  selector: 'app-squadra-conformita',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule, DecimalPipe, DatePipe],
  templateUrl: './squadra-conformita.component.html',
  styleUrl: './squadra-conformita.component.scss',
})
export class SquadraConformitaComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(SquadreApi);
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly data = signal<TeamComplianceResponse | null>(null);
  readonly busyPlayer = signal<number | null>(null);

  readonly form = this.fb.nonNullable.group({
    check_giocatori_ok: false,
    check_pagamento_ok: false,
    check_documenti_minori_ok: false,
    approva_squadra: false,
    stato_approvazione: ['in_attesa' as ApprovalStatus],
    check_note: [''],
  });

  ngOnInit(): void {
    this.load();
  }

  private getId(): number {
    return Number(this.route.snapshot.paramMap.get('id'));
  }

  load(): void {
    const id = this.getId();
    if (!Number.isSafeInteger(id) || id < 1) { this.error.set('ID squadra non valido.'); return; }
    this.loading.set(true);
    this.error.set('');
    this.api.getCompliance(id).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (res) => {
        this.data.set(res);
        this.patchForm(res);
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la verifica conformità.'),
    });
  }

  private patchForm(res: TeamComplianceResponse): void {
    const s = res.squadra;
    const stato = (s.stato_approvazione as ApprovalStatus) ?? 'in_attesa';
    this.form.patchValue({
      check_giocatori_ok: s.check_giocatori_ok === true,
      check_pagamento_ok: s.check_pagamento_ok === true,
      check_documenti_minori_ok: s.check_documenti_minori_ok === true,
      approva_squadra: stato === 'approvata',
      stato_approvazione: stato,
      check_note: s.check_note ?? s.approvazione_note ?? '',
    });
  }

  onApprovalToggle(checked: boolean): void {
    this.form.patchValue({
      approva_squadra: checked,
      stato_approvazione: checked ? 'approvata' : (this.form.controls.stato_approvazione.value === 'approvata' ? 'in_attesa' : this.form.controls.stato_approvazione.value),
    });
  }

  onStatusChange(status: string): void {
    const next = (status as ApprovalStatus) || 'in_attesa';
    this.form.patchValue({
      stato_approvazione: next,
      approva_squadra: next === 'approvata',
    });
  }

  save(): void {
    const id = this.getId();
    if (!Number.isSafeInteger(id) || id < 1) return;
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    const raw = this.form.getRawValue();
    const stato = raw.approva_squadra ? 'approvata' : raw.stato_approvazione;
    const payload: SaveTeamCompliancePayload = {
      check_giocatori_ok: raw.check_giocatori_ok,
      check_pagamento_ok: raw.check_pagamento_ok,
      check_documenti_minori_ok: raw.check_documenti_minori_ok,
      check_note: raw.check_note?.trim() || null,
      stato_approvazione: stato,
      autorizzata: stato === 'approvata',
      attiva: stato === 'approvata',
    };

    this.api.saveCompliance(id, payload).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.success.set('Verifica conformità salvata.');
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile salvare la verifica.'),
    });
  }

  generatePdf(playerId: number): void {
    if (this.busyPlayer() !== null) return;
    this.busyPlayer.set(playerId); this.error.set(''); this.success.set('');
    this.api.generateMinorConsent(playerId).pipe(finalize(() => this.busyPlayer.set(null))).subscribe({
      next: () => { this.success.set('PDF consenso minorenne generato.'); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Generazione PDF non riuscita.'),
    });
  }

  markMinor(playerId: number, action: 'inviata' | 'ricevuta' | 'autorizzata'): void {
    if (this.busyPlayer() !== null) return;
    this.busyPlayer.set(playerId); this.error.set(''); this.success.set('');
    this.api.markMinorConsent(playerId, action).pipe(finalize(() => this.busyPlayer.set(null))).subscribe({
      next: () => { this.success.set('Stato consenso minorenne aggiornato.'); this.load(); },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Aggiornamento stato non riuscito.'),
    });
  }

  openWhatsApp(playerId: number): void {
    if (this.busyPlayer() !== null) return;
    this.busyPlayer.set(playerId); this.error.set('');
    this.api.minorConsentWhatsApp(playerId).pipe(finalize(() => this.busyPlayer.set(null))).subscribe({
      next: (r) => window.open(r.whatsapp_url, '_blank', 'noopener'),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile creare link WhatsApp.'),
    });
  }

  downloadPdf(playerId: number): void {
    if (this.busyPlayer() !== null) return;
    this.busyPlayer.set(playerId); this.error.set('');
    this.http.get(this.api.minorConsentPdfUrl(playerId), { responseType: 'blob' })
      .pipe(finalize(() => this.busyPlayer.set(null)))
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `consenso-minorenne-${playerId}.pdf`;
          a.click();
          URL.revokeObjectURL(url);
        },
        error: () => this.error.set('Impossibile scaricare il PDF (verifica accesso staff).'),
      });
  }

  statusLabel(v: string | null | undefined): string {
    return ({
      in_attesa: 'In attesa',
      approvata: 'Approvata',
      respinta: 'Respinta',
      sospesa: 'Sospesa',
      non_conforme: 'Non conforme',
      esclusa: 'Esclusa',
    } as Record<string, string>)[v ?? ''] ?? (v || '-');
  }

  paymentLabel(v: string | null | undefined): string {
    return ({ non_pagato: 'Non pagato', parziale: 'Parziale', pagato: 'Pagato' } as Record<string, string>)[v ?? ''] ?? (v || '-');
  }

  iscrLabel(v: string | null | undefined): string {
    return ({
      non_registrato: 'Non registrato',
      invitato: 'Invitato',
      email_da_verificare: 'Email da verificare',
      in_attesa_genitore: 'Attesa genitore',
      completo: 'Completo',
      annullato: 'Annullato',
    } as Record<string, string>)[v ?? ''] ?? (v || '-');
  }

  paperLabel(v: string | null | undefined): string {
    return ({
      mancante: 'Mancante',
      generata: 'Generato',
      inviata: 'Inviato',
      firmata: 'Firmato',
      ricevuta: 'Ricevuto',
      validata: 'Validato',
      autorizzata: 'Autorizzato',
      respinta: 'Respinto',
      sostituita: 'Sostituito',
    } as Record<string, string>)[v ?? ''] ?? (v || '-');
  }

  badgeClass(ok: boolean | null | undefined): string {
    if (ok === true) return 'complete';
    if (ok === false) return 'cancelled';
    return 'pending';
  }

  badgeText(ok: boolean | null | undefined, trueText = 'OK', falseText = 'Mancante'): string {
    if (ok === true) return trueText;
    if (ok === false) return falseText;
    return 'Da verificare';
  }
}
