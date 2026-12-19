import rateLimit from 'express-rate-limit';

export const globalLimiter = rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false });

/** Anti brute-force su login e flussi auth sensibili, con chiave per IP. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: { code: 'too_many_requests', message: 'Troppi tentativi, riprova tra qualche minuto' } },
});
