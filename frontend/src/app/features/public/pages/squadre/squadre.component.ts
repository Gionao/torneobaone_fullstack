import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SquadreApi, SquadraPubblica } from '@core/api/squadre.api';

@Component({
  selector: 'app-squadre',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './squadre.component.html',
  styleUrl: './squadre.component.scss',
})
export class SquadreComponent implements OnInit {
  private readonly api = inject(SquadreApi);
  squadre: SquadraPubblica[] = [];
  loading = true;

  ngOnInit(): void {
    this.api.listPublic().subscribe({
      next: (res) => { this.squadre = res.squadre ?? []; this.loading = false; },
      error: () => { this.squadre = []; this.loading = false; },
    });
  }
}
