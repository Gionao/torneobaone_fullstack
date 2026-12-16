import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-squadre',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './squadre.component.html',
  styleUrl: './squadre.component.scss',
})
export class SquadreComponent { squadre: any[] = []; }
