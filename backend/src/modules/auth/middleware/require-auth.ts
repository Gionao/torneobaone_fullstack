import { RequestHandler } from 'express';
import { unauthorized } from '../../../common/errors';
import { verifyAccessToken } from '../jwt.service';
import { loadPrincipal } from '../principal.loader';

/** Verifica il Bearer JWT e ricarica il principal dal DB (account disattivato / token_version cambiata => 401). */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.get('authorization');
    const qToken = typeof req.query.token === 'string' ? req.query.token : null;
    const bearer = header?.startsWith('Bearer ') ? header.slice(7) : qToken;
    if (!bearer) throw unauthorized();
    let claims;
    try { claims = verifyAccessToken(bearer); } catch { throw unauthorized('Token non valido o scaduto'); }
    const loaded = await loadPrincipal(claims.kind, claims.userId);
    if (!loaded || loaded.tokenVersion !== claims.tv) throw unauthorized('Sessione non più valida');
    req.principal = loaded.principal;
    next();
  } catch (e) { next(e); }
};
