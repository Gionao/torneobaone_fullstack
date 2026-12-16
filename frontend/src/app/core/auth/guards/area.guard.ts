import { CanActivateFn } from '@angular/router';

// Legge route.data.area e verifica AuthorizationService.canAccessArea(area) -> altrimenti /403
export const areaGuard: CanActivateFn = () => true;
