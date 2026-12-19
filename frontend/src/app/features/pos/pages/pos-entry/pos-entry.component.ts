import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthorizationService } from '@core/auth/services/authorization.service';

@Component({
  selector: 'app-pos-entry',
  standalone: true,
  template: '<p style="padding:2rem;color:#aebccc">Reindirizzamento…</p>',
})
export class PosEntryComponent implements OnInit {
  private readonly authz = inject(AuthorizationService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    if (this.authz.hasCapability('pos.operator') || this.authz.hasCapability('pos.admin')) {
      this.router.navigateByUrl('/pos/operatore', { replaceUrl: true });
    } else if (this.authz.hasCapability('pos.bar')) {
      this.router.navigateByUrl('/pos/bar', { replaceUrl: true });
    } else if (this.authz.hasCapability('pos.kitchen')) {
      this.router.navigateByUrl('/pos/cucina', { replaceUrl: true });
    } else {
      this.router.navigateByUrl('/403', { replaceUrl: true });
    }
  }
}
