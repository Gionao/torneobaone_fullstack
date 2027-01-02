import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './giocatori.controller';
import * as minor from './minor-consent.controller';

export const router = Router();

router.get('/', requireCapability('torneo.players', 'partite.manage'), c.list);
router.post('/', requireCapability('torneo.players'), c.create);
router.get('/:id/consenso-minore', requireCapability('torneo.players'), minor.getMinorConsent);
router.post('/:id/consenso-minore/genera', requireCapability('torneo.players'), minor.generateMinorConsent);
router.get('/:id/consenso-minore/pdf', requireCapability('torneo.players'), minor.downloadMinorConsent);
router.get('/:id/consenso-minore/whatsapp', requireCapability('torneo.players'), minor.minorConsentWhatsApp);
router.patch('/:id/consenso-minore/stato', requireCapability('torneo.players'), minor.markMinorConsent);
router.post('/:id/account/attivazione', requireCapability('torneo.players'), c.sendActivationLink);
router.post('/:id/account/disabilita', requireCapability('torneo.players'), c.disableAccount);
router.post('/:id/account/riabilita', requireCapability('torneo.players'), c.enableAccount);
router.post('/:id/account/reset-password', requireCapability('torneo.players'), c.sendResetLink);
router.get('/:id', requireCapability('torneo.players'), c.detail);
router.put('/:id', requireCapability('torneo.players'), c.update);
router.delete('/:id', requireCapability('torneo.players'), c.remove);
