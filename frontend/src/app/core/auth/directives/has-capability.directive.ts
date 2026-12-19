import { Directive } from '@angular/core';
// *appHasCapability="'torneo.payments'"  -> mostra/nasconde elementi UI (mai sostituto dei guard server)
@Directive({ selector: '[appHasCapability]', standalone: true })
export class HasCapabilityDirective {}
