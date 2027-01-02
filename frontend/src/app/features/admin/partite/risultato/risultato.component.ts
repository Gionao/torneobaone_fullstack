import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuthorizationService } from '@core/auth/services/authorization.service';

interface Partita {
  id: number; casa_nome: string; ospite_nome: string; fase_nome: string;
  data_ora: string | null; campo: string | null;
  gol_casa: number | null; gol_osp: number | null;
  shootout_casa: number | null; shootout_osp: number | null; giocata: boolean;
  casa_stato_approvazione?: string | null; osp_stato_approvazione?: string | null;
}

@Component({
  selector: 'app-risultato',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './risultato.component.html',
  styleUrl: './risultato.component.scss',
})
export class RisultatoComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authz = inject(AuthorizationService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly partita = signal<Partita | null>(null);
  readonly canEditRisultato = this.authz.hasAnyCapability(['partite.manage', 'partite.risultato']);
  readonly canEditEventi = this.authz.hasAnyCapability(['partite.manage', 'partite.eventi']);

  readonly form = this.fb.group({
    gol_casa: [null as number | null],
    gol_osp: [null as number | null],
    shootout_casa: [null as number | null],
    shootout_osp: [null as number | null],
    giocata: [true],
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) { this.error.set('ID partita non valido.'); this.loading.set(false); return; }
    this.http.get<{ partita: Partita }>(`/api/admin/partite/${id}`).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (r) => {
        this.partita.set(r.partita);
        this.form.patchValue({
          gol_casa: r.partita.gol_casa,
          gol_osp: r.partita.gol_osp,
          shootout_casa: r.partita.shootout_casa,
          shootout_osp: r.partita.shootout_osp,
          giocata: r.partita.giocata,
        });
      },
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Impossibile caricare la partita.'),
    });
  }

  save(): void {
    const p = this.partita();
    if (!p) return;
    this.saving.set(true); this.error.set('');
    const v = this.form.getRawValue();
    const payload = {
      gol_casa: v.gol_casa === null || v.gol_casa === ('' as any) ? null : Number(v.gol_casa),
      gol_osp: v.gol_osp === null || v.gol_osp === ('' as any) ? null : Number(v.gol_osp),
      shootout_casa: v.shootout_casa === null || v.shootout_casa === ('' as any) ? null : Number(v.shootout_casa),
      shootout_osp: v.shootout_osp === null || v.shootout_osp === ('' as any) ? null : Number(v.shootout_osp),
      giocata: !!v.giocata,
    };
    this.http.put(`/api/admin/partite/${p.id}/risultato`, payload).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.router.navigateByUrl('/admin/partite'),
      error: (err) => this.error.set(err?.error?.message ?? err?.error?.error?.message ?? 'Salvataggio non riuscito.'),
    });
  }

  teamPlayable(stato: string | null | undefined): boolean { return stato === 'approvata'; }
  teamStatusLabel(stato: string | null | undefined): string {
    return ({ in_attesa: 'In attesa', approvata: 'Approvata', respinta: 'Respinta', sospesa: 'Sospesa', non_conforme: 'Non conforme', esclusa: 'Esclusa' } as Record<string, string>)[stato ?? ''] ?? (stato || 'Sconosciuto');
  }
}
