import { RequestHandler } from 'express';
import { forbidden, unauthorized } from '../../../common/errors';
import { queryOne } from '../../../db/pool';
import { CaptainPrincipal } from '../principal.types';

interface CaptainTeamRow { id: number; autorizzata: boolean }

const captain = (req: Parameters<RequestHandler>[0]): CaptainPrincipal | null =>
  req.principal?.kind === 'capitano' ? req.principal : null;

const positiveId = (value: unknown): number | null => {
  const id = typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

const requestedTeamId = (req: Parameters<RequestHandler>[0], owner: CaptainPrincipal) =>
  positiveId(req.params.squadraId)
  ?? positiveId(req.body?.squadraId)
  ?? positiveId(req.body?.id_squadra)
  ?? positiveId(req.query.squadraId)
  ?? owner.squadraId;

async function findOwnedTeam(teamId: number, userId: number): Promise<CaptainTeamRow | null> {
  return queryOne<CaptainTeamRow>(
    `SELECT s.id, s.autorizzata
       FROM squadre s JOIN capitani c ON c.id = s.id_capitano
      WHERE s.id = $1 AND c.id_utente = $2`,
    [teamId, userId],
  );
}

export const requireOwnCaptainTeam: RequestHandler = async (req, res, next) => {
  try {
    const owner = captain(req);
    if (!req.principal) throw unauthorized();
    if (!owner) throw forbidden();
    const teamId = requestedTeamId(req, owner);
    if (!teamId) throw forbidden('Non hai una squadra assegnata.');
    const team = await findOwnedTeam(teamId, owner.userId);
    if (!team) throw forbidden('La squadra richiesta non appartiene al tuo account.');
    res.locals.captainTeam = team;
    next();
  } catch (error) { next(error); }
};

export const requireOwnAuthorizedCaptainTeam: RequestHandler = async (req, res, next) => {
  try {
    const owner = captain(req);
    if (!req.principal) throw unauthorized();
    if (!owner) throw forbidden();
    const teamId = requestedTeamId(req, owner);
    if (!teamId) throw forbidden('Non hai una squadra assegnata.');
    const team = await findOwnedTeam(teamId, owner.userId);
    if (!team || !team.autorizzata) throw forbidden('Squadra non autorizzata.');
    res.locals.captainTeam = team;
    next();
  } catch (error) { next(error); }
};

export const requireOwnAuthorizedCaptainPlayer: RequestHandler = async (req, res, next) => {
  try {
    const owner = captain(req);
    if (!req.principal) throw unauthorized();
    if (!owner) throw forbidden();
    const playerId = positiveId(req.params.id);
    if (!playerId) throw forbidden();
    const player = await queryOne<{ id: number; squadra_id: number; autorizzata: boolean }>(
      `SELECT g.id, g.id_squadra AS squadra_id, s.autorizzata
         FROM giocatori g
         JOIN squadre s ON s.id = g.id_squadra
         JOIN capitani c ON c.id = s.id_capitano
        WHERE g.id = $1 AND c.id_utente = $2`,
      [playerId, owner.userId],
    );
    if (!player || !player.autorizzata) throw forbidden('Il giocatore non è autorizzato nel tuo ambito.');

    const destinationTeamId = positiveId(req.body?.squadraId) ?? positiveId(req.body?.id_squadra);
    if (destinationTeamId) {
      const destination = await findOwnedTeam(destinationTeamId, owner.userId);
      if (!destination || !destination.autorizzata) throw forbidden('La squadra di destinazione non è autorizzata.');
      res.locals.captainTeam = destination;
    }
    res.locals.captainPlayer = player;
    next();
  } catch (error) { next(error); }
};
