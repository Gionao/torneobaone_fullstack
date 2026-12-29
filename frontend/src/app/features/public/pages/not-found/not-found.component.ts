import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '@core/seo/seo.service';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.scss',
})
export class NotFoundComponent implements OnInit {
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.update({
      title: 'Pagina non trovata (404) | Torneo Baone',
      description: 'La pagina che cerchi non esiste o è stata spostata. Torna alla home del Torneo Baone per trovare calendario, classifica e squadre.',
      path: '/404',
      robots: 'noindex, nofollow',
    });
  }
}
