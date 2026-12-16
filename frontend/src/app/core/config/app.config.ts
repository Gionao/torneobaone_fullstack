import { environment } from '@env/environment';

export const APP_CONFIG = {
  apiUrl: environment.apiUrl,
  siteName: environment.siteName,
  maxSquadre: environment.maxSquadre,
  // Sottodomini storici: admin.torneobaone.it / pos.torneobaone.it (ora route interne)
} as const;
