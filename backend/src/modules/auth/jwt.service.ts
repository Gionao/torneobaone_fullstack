import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { env } from '../../config/env';

export type PrincipalKind = 'staff' | 'capitano' | 'giocatore';
export interface AccessClaims { sub: string; kind: PrincipalKind; tv: number }

export function signAccessToken(kind: PrincipalKind, userId: number, tokenVersion: number): string {
  return jwt.sign({ kind, tv: tokenVersion }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256', subject: String(userId), jwtid: randomUUID(),
    issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE, expiresIn: env.JWT_ACCESS_TTL_SECONDS,
  });
}

export function verifyAccessToken(token: string): { userId: number; kind: PrincipalKind; tv: number } {
  const p = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'], issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE,
  }) as unknown as AccessClaims;
  const userId = Number(p.sub);
  if (!Number.isSafeInteger(userId) || userId < 1
      || !['staff', 'capitano', 'giocatore'].includes(p.kind)
      || !Number.isSafeInteger(p.tv) || p.tv < 0) throw new Error('claims non validi');
  return { userId, kind: p.kind, tv: p.tv };
}
