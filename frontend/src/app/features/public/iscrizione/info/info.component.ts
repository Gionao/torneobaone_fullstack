import { Component, OnInit, inject } from '@angular/core';
import { SeoService } from '@core/seo/seo.service';

@Component({
  selector: 'app-info',
  standalone: true,
  templateUrl: './info.component.html',
  styleUrl: './info.component.scss',
})
export class InfoComponent implements OnInit {
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.update({
      title: 'Iscrizioni torneo calcio a 5 a Baone | Torneo Baone',
      description: 'Iscrivi la tua squadra al Torneo Baone di calcio a 5. Scopri come funziona la registrazione, i documenti utili e contatta gli organizzatori.',
      path: '/iscrizione',
      jsonLd: [
        this.seo.buildBreadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Iscrizione', path: '/iscrizione' },
        ]),
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          inLanguage: 'it-IT',
          mainEntity: [
            { '@type': 'Question', name: 'Chi può iscriversi al Torneo Baone?', acceptedAnswer: { '@type': 'Answer', text: 'Possono partecipare giocatori dai 16 anni in su. Per i minorenni serve la conferma di un genitore o tutore.' } },
            { '@type': 'Question', name: 'Come iscrivo una squadra?', acceptedAnswer: { '@type': 'Answer', text: 'Il capitano crea un account, registra la squadra e invita i giocatori dal proprio profilo, poi completa moduli e pagamento.' } },
            { '@type': 'Question', name: "Quanto costa l'iscrizione?", acceptedAnswer: { '@type': 'Answer', text: 'La quota indicata sul sito è di 180 euro a squadra. Verificare la conferma definitiva con gli organizzatori.' } },
            { '@type': 'Question', name: "Quando scade l'iscrizione?", acceptedAnswer: { '@type': 'Answer', text: 'La pagina Iscrizione indica la scadenza del 10 giugno per moduli e pagamento. Verificare la data ufficiale con gli organizzatori.' } },
            { '@type': 'Question', name: 'Quanti giocatori servono in una squadra?', acceptedAnswer: { '@type': 'Answer', text: 'Il sito indica da 8 a 10 giocatori per squadra.' } },
            { '@type': 'Question', name: 'Chi organizza il torneo e come vi contatto?', acceptedAnswer: { '@type': 'Answer', text: 'Il torneo è organizzato dal Patronato San Lorenzo di Baone. Contatti: torneobaone@gmail.com e i riferimenti nella pagina Iscrizione.' } },
          ],
        },
      ],
    });
  }
}
