import { Router } from 'express';
import { validate } from '../../common/middleware/validate';
import { authLimiter } from '../../common/middleware/rate-limit';
import * as c from './auth.controller';
import * as s from './auth.schemas';
import { requireAuth } from './middleware/require-auth';

/** /api/auth — punto d'ingresso unico per tutte le identità applicative. */
export const router = Router();

router.post('/login', authLimiter, validate({ body: s.loginBody }), c.login);
router.post('/refresh', authLimiter, c.refresh);
router.post('/logout', authLimiter, c.logout);
router.get('/me', requireAuth, c.me);
router.post('/change-password', authLimiter, requireAuth, validate({ body: s.changePasswordBody }), c.changePassword);

// flussi capitano (account pubblici)
router.post('/register-captain', authLimiter, validate({ body: s.registerCaptainBody }), c.registerCaptain);
router.post('/verify-email', authLimiter, validate({ body: s.tokenBody }), c.verifyEmail);
router.post('/resend-verification', authLimiter, validate({ body: s.emailBody }), c.resendVerification);
router.post('/forgot-password', authLimiter, validate({ body: s.emailBody }), c.forgotPassword);
router.post('/reset-password', authLimiter, validate({ body: s.resetPasswordBody }), c.resetPassword);
router.post('/account-deletion-request', authLimiter, requireAuth, c.requestAccountDeletion);

// attivazione account giocatore
router.post('/player/request-activation', authLimiter, validate({ body: s.emailBody }), c.requestPlayerActivation);
router.post('/player/activate', authLimiter, validate({ body: s.playerActivateBody }), c.activatePlayerAccount);
