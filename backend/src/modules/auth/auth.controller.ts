import { CookieOptions, Request, RequestHandler, Response } from 'express';
import { env, isProd } from '../../config/env';
import * as auth from './auth.service';
import { IssuedSession } from './auth.service';

const COOKIE = 'tb_refresh';
export const refreshCookieOptions = (): CookieOptions => ({
  httpOnly: true, secure: isProd || env.COOKIE_SAMESITE === 'none', sameSite: env.COOKIE_SAMESITE,
  path: '/api/auth', maxAge: env.REFRESH_TTL_DAYS * 86_400_000,
});
const ctx = (req: Request) => ({ ip: req.ip, userAgent: req.get('user-agent') ?? undefined });
const body = (s: IssuedSession) => ({ accessToken: s.accessToken, expiresIn: s.expiresIn, ...s.session });
const send = (res: Response, s: IssuedSession, status = 200) => {
  res.cookie(COOKIE, s.refreshToken, refreshCookieOptions());
  res.status(status).json(body(s));
};

export const login: RequestHandler = async (req, res) => send(res, await auth.login(req.body.identifier, req.body.password, ctx(req)));
export const refresh: RequestHandler = async (req, res) => {
  try { send(res, await auth.refresh(req.cookies?.[COOKIE], ctx(req))); }
  catch (e) { res.clearCookie(COOKIE, { ...refreshCookieOptions(), maxAge: undefined }); throw e; }
};
export const logout: RequestHandler = async (req, res) => {
  await auth.logout(req.cookies?.[COOKIE]);
  res.clearCookie(COOKIE, { ...refreshCookieOptions(), maxAge: undefined });
  res.status(204).end();
};
export const me: RequestHandler = async (req, res) => { res.json(await auth.getSession(req.principal!)); };
export const changePassword: RequestHandler = async (req, res) =>
  send(res, await auth.changePassword(req.principal!, req.body.currentPassword, req.body.newPassword, ctx(req)));

export const registerCaptain: RequestHandler = async (req, res) => { await auth.registerCaptain(req.body); res.status(201).json({ ok: true }); };
export const verifyEmail: RequestHandler = async (req, res) => { await auth.verifyEmail(req.body.token); res.json({ ok: true }); };
export const resendVerification: RequestHandler = async (req, res) => { await auth.resendVerification(req.body.email); res.json({ ok: true }); };
export const forgotPassword: RequestHandler = async (req, res) => { await auth.forgotPassword(req.body.email); res.json({ ok: true }); };
export const resetPassword: RequestHandler = async (req, res) => { await auth.resetPassword(req.body.token, req.body.password); res.json({ ok: true }); };

export const requestAccountDeletion: RequestHandler = async (req, res) => {
  await auth.requestAccountDeletion(req.principal!);
  res.clearCookie(COOKIE, { ...refreshCookieOptions(), maxAge: undefined });
  res.json({ ok: true });
};

export const requestPlayerActivation: RequestHandler = async (req, res) => {
  await auth.requestPlayerActivation(req.body.email);
  res.json({ ok: true });
};

export const activatePlayerAccount: RequestHandler = async (req, res) => {
  await auth.activatePlayerAccount(req.body.token, req.body.password);
  res.json({ ok: true });
};
