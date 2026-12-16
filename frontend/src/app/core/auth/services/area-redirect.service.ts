import { Injectable } from '@angular/core';
// Dopo il login decide dove mandare l'utente:
//  - capitano            -> /capitano
//  - staff con 1 area    -> area (pos: operatore -> /pos/operatore, bar -> /pos/bar, cucina -> /pos/cucina)
//  - staff con >1 aree / super admin -> /account/aree (selettore)
//  - solo settore partite (telecronista/gestore) -> /admin/partite
@Injectable({ providedIn: 'root' })
export class AreaRedirectService {}
