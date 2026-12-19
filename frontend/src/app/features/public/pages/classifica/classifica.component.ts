import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClassificaApi } from '@core/api/classifica.api';

@Component({
  selector: 'app-classifica',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './classifica.component.html',
  styleUrl: './classifica.component.scss',
})
export class ClassificaComponent implements OnInit {
  private readonly api = inject(ClassificaApi);
  rows: any[] = [];
  cannonieri: any[] = [];
  loading = true;
  msgClassificaVuota = [
    'Partite non ancora giocate',
    'Non ci sono abbastanza dati per stilare una classifica',
    'Classifica in arrivo',
  ][Math.floor(Math.random() * 3)];

  ngOnInit(): void {
    this.api.get().subscribe({
      next: (res) => { this.rows = res.rows ?? []; this.cannonieri = res.cannonieri ?? []; this.loading = false; },
      error: () => { this.rows = []; this.cannonieri = []; this.loading = false; },
    });
  }
}
