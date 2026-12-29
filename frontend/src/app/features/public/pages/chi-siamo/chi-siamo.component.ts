import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '@core/seo/seo.service';

@Component({
  selector: 'app-chi-siamo',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './chi-siamo.component.html',
  styleUrl: './chi-siamo.component.scss',
})
export class ChiSiamoComponent implements OnInit {
  private readonly seo = inject(SeoService);
  readonly ultimoAggiornamento = '29/12/2026'; // TODO: aggiornare a ogni modifica dei contenuti della pagina

  ngOnInit(): void {
    this.seo.update({
      title: 'Chi siamo: il torneo di calcio a 5 | Torneo Baone',
      description: "Scopri cos'è il Torneo Baone: torneo di calcio a 5 a Baone organizzato dal Patronato San Lorenzo. Chi può partecipare, dove si gioca e come iscriversi.",
      path: '/chi-siamo',
      jsonLd: [
        this.seo.buildBreadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Chi siamo', path: '/chi-siamo' },
        ]),
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          inLanguage: 'it-IT',
          mainEntity: [
            { '@type': 'Question', name: "Cos'è il Torneo Baone?", acceptedAnswer: { '@type': 'Answer', text: 'È un torneo di calcio a 5 estivo organizzato dal Patronato San Lorenzo a Baone (PD), aperto a giocatori dai 16 anni in su.' } },
            { '@type': 'Question', name: 'Dove si svolge il Torneo Baone?', acceptedAnswer: { '@type': 'Answer', text: 'Al Campetto di Baone. Per gli orari delle partite consulta il calendario sul sito.' } },
            { '@type': 'Question', name: 'Come posso iscrivermi al torneo di Baone?', acceptedAnswer: { '@type': 'Answer', text: 'Il capitano registra la squadra dalla pagina Iscrizione, poi invita i giocatori e completa moduli e pagamento.' } },
            { '@type': 'Question', name: 'Chi può giocare?', acceptedAnswer: { '@type': 'Answer', text: 'Giocatori dai 16 anni in su. Per i minorenni serve la conferma di un genitore o tutore.' } },
            { '@type': 'Question', name: 'Dove trovo calendario e risultati?', acceptedAnswer: { '@type': 'Answer', text: 'Nel calendario trovi le partite e nel dettaglio partita trovi il tabellino. La classifica è aggiornata in base ai risultati.' } },
          ],
        },
      ],
    });
  }
}
