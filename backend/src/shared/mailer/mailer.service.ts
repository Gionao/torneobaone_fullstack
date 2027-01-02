import nodemailer from 'nodemailer';
import { env } from '../../config/env';

const transport = nodemailer.createTransport({
  host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_SECURE === 'true',
  auth: env.SMTP_USERNAME ? { user: env.SMTP_USERNAME, pass: env.SMTP_PASSWORD } : undefined,
});
const from = `"${env.MAIL_FROM_NAME}" <${env.MAIL_FROM_ADDRESS}>`;
const link = (path: string, token: string) => `${env.APP_URL}${path}?token=${encodeURIComponent(token)}`;
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]!));

function renderEmail(options: { preheader: string; title: string; intro: string; buttonLabel?: string; buttonUrl?: string; note?: string; footer?: string }): string {
  const button = options.buttonUrl && options.buttonLabel
    ? `<tr><td style="padding:8px 0 24px 0;"><a href="${options.buttonUrl}" style="display:inline-block;background:#c9a84c;color:#0d1b2a;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;letter-spacing:0.4px;padding:14px 22px;border-radius:8px;">${escapeHtml(options.buttonLabel)}</a></td></tr>`
    : '';
  const note = options.note ? `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.7;color:#5c6b7a;">${escapeHtml(options.note)}</p>` : '';
  const footer = options.footer ?? 'Se non hai richiesto questa comunicazione, puoi ignorare questa email.';
  return `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(options.title)}</title></head>
<body style="margin:0;padding:0;background:#f3f5f7;font-family:Arial,Helvetica,sans-serif;color:#17212b;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f7;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border:1px solid #e6e9ee;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#0d1b2a;padding:28px 32px;border-bottom:4px solid #c9a84c;">
          <p style="margin:0 0 6px 0;font-size:12px;letter-spacing:1.8px;text-transform:uppercase;color:#c9a84c;font-weight:700;">Torneo Calcio a 5 Baone</p>
          <h1 style="margin:0;font-size:28px;line-height:1.2;color:#ffffff;font-weight:700;">${escapeHtml(options.title)}</h1>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 20px 0;font-size:16px;line-height:1.75;color:#24313d;">${escapeHtml(options.intro)}</p>
          <table role="presentation" cellpadding="0" cellspacing="0">${button}</table>
          ${note}
          ${options.buttonUrl ? `<p style="margin:0;font-size:12px;line-height:1.7;color:#7a8794;word-break:break-word;">Se il pulsante non funziona, copia e incolla questo link nel browser:<br><a href="${options.buttonUrl}" style="color:#8a6a1f;">${options.buttonUrl}</a></p>` : ''}
        </td></tr>
        <tr><td style="padding:20px 32px;background:#fafbfc;border-top:1px solid #e6e9ee;">
          <p style="margin:0;font-size:12px;line-height:1.7;color:#6b7785;">${escapeHtml(footer)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

type MailAttachment = { filename: string; content: Buffer; contentType?: string };

async function send(to: string, subject: string, html: string, attachments?: MailAttachment[]) {
  try { await transport.sendMail({ from, to, subject, html, attachments }); }
  catch (err) { console.error('invio email fallito', subject, (err as Error).message); } // non blocca il flusso
}

export const sendEmailVerification = (to: string, nome: string, token: string) =>
  send(to, 'Conferma il tuo account', renderEmail({
    preheader: 'Conferma il tuo indirizzo email per attivare l’account.',
    title: 'Conferma il tuo account',
    intro: `Ciao ${nome}, abbiamo ricevuto la richiesta di registrazione per il Torneo di Baone. Per completare l’attivazione e accedere all’area riservata, conferma il tuo indirizzo email.`,
    buttonLabel: 'Conferma indirizzo email',
    buttonUrl: link('/auth/verifica-email', token),
    note: 'Il link è valido per 24 ore.',
  }));

export const sendPasswordReset = (to: string, nome: string, token: string) =>
  send(to, 'Reimposta la password', renderEmail({
    preheader: 'Reimposta la password del tuo account Torneo Baone.',
    title: 'Reimposta la password',
    intro: `Ciao ${nome}, abbiamo ricevuto una richiesta di reimpostazione password. Se sei stato tu, puoi scegliere una nuova password dal pulsante qui sotto.`,
    buttonLabel: 'Imposta nuova password',
    buttonUrl: link('/auth/reset-password', token),
    note: 'Il link è valido per 1 ora.',
    footer: 'Se non hai richiesto la reimpostazione, puoi ignorare questa email: la password attuale resterà valida.',
  }));

export const sendPlayerEmailVerification = (to: string, nome: string, token: string) =>
  send(to, 'Verifica la tua email', renderEmail({
    preheader: 'Conferma la tua email per completare l’iscrizione al torneo.',
    title: 'Completa la tua iscrizione',
    intro: `Ciao ${nome}, per completare l’iscrizione come giocatore al Torneo di Baone conferma il tuo indirizzo email.`,
    buttonLabel: 'Verifica la tua email',
    buttonUrl: link('/iscrizione/verifica-email', token),
    note: 'Il link è valido per 72 ore.',
  }));

export const sendPlayerInvitation = (to: string, nome: string, token: string) =>
  send(to, 'Invito a completare l’iscrizione al Torneo Baone', renderEmail({
    preheader: 'Il tuo capitano ti ha invitato a completare l’iscrizione.',
    title: 'Invito iscrizione giocatore',
    intro: `Ciao ${nome}, il capitano della tua squadra ti ha invitato a completare la registrazione come giocatore al Torneo di Baone.`,
    buttonLabel: 'Completa l’iscrizione',
    buttonUrl: link('/iscrizione/giocatore', token),
    note: 'Il link è valido per 72 ore.',
  }));

export const sendPlayerAccountActivation = (to: string, nome: string, token: string) =>
  send(to, 'Attiva il tuo account giocatore', renderEmail({
    preheader: 'Imposta la password per accedere all\'area giocatore.',
    title: 'Attiva il tuo account',
    intro: `Ciao ${nome}, puoi attivare il tuo account giocatore del Torneo di Baone impostando una password. Dopo l'attivazione potrai accedere all'area giocatore con la tua email.`,
    buttonLabel: 'Attiva account',
    buttonUrl: link('/auth/attiva-account', token),
    note: 'Il link è valido per 24 ore.',
    footer: 'Se non hai richiesto l\'attivazione, puoi ignorare questa email.',
  }));

export const sendParentConsent = (to: string, nome: string, nomeGiocatore: string, token: string) =>
  send(to, 'Conferma iscrizione minorenne', renderEmail({
    preheader: 'Conferma i consensi per completare l’iscrizione del minorenne.',
    title: 'Conferma iscrizione minorenne',
    intro: `Buongiorno ${nome}, è richiesta la tua conferma per completare l’iscrizione di ${nomeGiocatore} al Torneo di Baone.`,
    buttonLabel: 'Rivedi e conferma',
    buttonUrl: link('/iscrizione/conferma-genitore', token),
    note: 'Il link è valido per 72 ore.',
  }));

export const sendMinorConsentPdfToParent = (
  to: string,
  nomeGenitore: string,
  nomeGiocatore: string,
  pdf: Buffer,
  fileName: string,
) =>
  send(to, 'Modulo consenso minorenne - Torneo Baone', renderEmail({
    preheader: 'Scarica, compila e firma il modulo consenso per il minorenne.',
    title: 'Modulo consenso minorenne',
    intro: `Buongiorno ${nomeGenitore}, in allegato trovi il modulo di consenso precompilato per l'iscrizione di ${nomeGiocatore} al Torneo di Baone. Scarica il PDF, compilalo nelle parti mancanti e fallo firmare dal genitore/tutore.`,
    note: "Dopo la compilazione e la firma, consegna il modulo originale allo staff organizzatore secondo le indicazioni ricevute. Il modulo allegato è riservato all'iscrizione del minorenne.",
    footer: 'Se non riconosci questa comunicazione, contatta lo staff del Torneo Baone.',
  }), [{ filename: fileName, content: pdf, contentType: 'application/pdf' }]);

export const sendAccountDeletionRequest = (details: { userId: number; displayName: string; email: string | null; kind: string }) =>
  send('torneobaone@gmail.com', 'Richiesta cancellazione account', renderEmail({
    preheader: 'Un utente ha richiesto la cancellazione del proprio account.',
    title: 'Richiesta cancellazione account',
    intro: `È stata ricevuta una richiesta di cancellazione/disattivazione account. Utente: ${details.displayName} (ID utente: ${details.userId}, tipo: ${details.kind}${details.email ? `, email: ${details.email}` : ''}). L’accesso è stato disattivato automaticamente; verifica la richiesta e procedi con l’eventuale cancellazione definitiva dai dati amministrativi.`,
    note: 'Questa email è stata generata automaticamente dal sistema Torneo Baone.',
    footer: 'Messaggio interno di gestione account.',
  }));

export const sendStaffCredentials = (to: string, nome: string, username: string, password: string) =>
  send(to, 'Credenziali accesso area staff - Torneo Baone', renderEmail({
    preheader: 'Il tuo account staff è stato creato.',
    title: 'Account staff creato',
    intro: `Ciao ${nome || username}, è stato creato un account per accedere all'area riservata del Torneo di Baone. Credenziali di accesso: username "${username}" — password temporanea "${password}".`,
    buttonLabel: 'Accedi',
    buttonUrl: `${env.APP_URL}/auth/login`,
    note: 'Al primo accesso ti verrà richiesto di cambiare la password. Conserva queste credenziali in modo sicuro.',
    footer: 'Se non ti aspettavi questa email, contatta l’amministratore del torneo.',
  }));
