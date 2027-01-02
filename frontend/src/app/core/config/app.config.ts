import { environment } from '@env/environment';

export const APP_CONFIG = {
  apiUrl: environment.apiUrl,
  siteName: environment.siteName,
  maxSquadre: environment.maxSquadre,
  // Limite rosa: totale giocatori in squadra (capitano incluso). "Previsti" = oltre al capitano.
  maxGiocatoriSquadra: 12,
  maxGiocatoriPrevisti: 11,
  // Sottodomini storici: admin.torneobaone.it / pos.torneobaone.it (ora route interne)
} as const;
