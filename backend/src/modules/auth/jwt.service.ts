import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { env } from '../../config/env';

export type PrincipalKind = 'staff' | 'capitano' | 'giocatore';
export interface AccessClaims { sub: string; kind: PrincipalKind; tv: number }

export function signAccessToken(kind: PrincipalKind, id: number, tokenVersion: number): string {
  return jwt.sign({ kind, tv: tokenVersion }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256', subject: String(id), jwtid: randomUUID(),
    issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE, expiresIn: env.JWT_ACCESS_TTL_SECONDS,
  });
}

export function verifyAccessToken(token: string): { id: number; kind: PrincipalKind; tv: number } {
  const p = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'], issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE,
  }) as unknown as AccessClaims;
  const id = Number(p.sub);
  if (!Number.isInteger(id) || !['staff', 'capitano', 'giocatore'].includes(p.kind)) throw new Error('claims non validi');
  return { id, kind: p.kind, tv: p.tv };
}
