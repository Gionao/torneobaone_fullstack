import nodemailer from 'nodemailer';
import { env } from '../../config/env';

const transport = nodemailer.createTransport({
  host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_SECURE === 'true',
  auth: env.SMTP_USERNAME ? { user: env.SMTP_USERNAME, pass: env.SMTP_PASSWORD } : undefined,
});
const from = `"${env.MAIL_FROM_NAME}" <${env.MAIL_FROM_ADDRESS}>`;
const link = (path: string, token: string) => `${env.APP_URL}${path}?token=${encodeURIComponent(token)}`;

async function send(to: string, subject: string, html: string) {
  try { await transport.sendMail({ from, to, subject, html }); }
  catch (err) { console.error('invio email fallito', subject, (err as Error).message); } // non blocca il flusso
}

export const sendEmailVerification = (to: string, nome: string, token: string) =>
  send(to, 'Conferma il tuo indirizzo email', `<p>Ciao ${nome},</p><p><a href="${link('/auth/verifica-email', token)}">Conferma email</a> (valido 24 ore).</p>`);

export const sendPasswordReset = (to: string, nome: string, token: string) =>
  send(to, 'Reimposta la password', `<p>Ciao ${nome},</p><p><a href="${link('/auth/reset-password', token)}">Reimposta password</a> (valido 1 ora).</p>`);
