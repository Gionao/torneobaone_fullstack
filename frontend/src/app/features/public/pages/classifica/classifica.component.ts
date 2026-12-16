import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-classifica',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './classifica.component.html',
  styleUrl: './classifica.component.scss',
})
export class ClassificaComponent {
  rows: any[] = [];
  cannonieri: any[] = [];
  msgClassificaVuota = [
    'Partite non ancora giocate',
    'Non ci sono abbastanza dati per stilare una classifica',
    'Classifica in arrivo',
  ][Math.floor(Math.random() * 3)];
  cls = '';
  pos = 0;
  dr = 0;
}
