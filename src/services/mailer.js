// Outgoing email (OTP codes) through Nodemailer. Defaults target Mailjet SMTP (in-v3.mailjet.com):
// SMTP_USER = Mailjet API key, SMTP_PASS = Mailjet secret key, MAIL_FROM = a sender/domain verified in
// Mailjet. Without SMTP_USER/SMTP_PASS (e.g. local development) the message is printed to the console.
import nodemailer from 'nodemailer';
import { accountExistsEmail, otpEmail } from './emailTemplates.js';

let transport = null;

const clean = (value) => String(value ?? '').trim().replace(/^["']|["']$/g, '');

/**
 * SMTP settings from the environment, forgiving of common mistakes in dashboard values:
 * stray spaces/quotes, spaces inside a pasted key, and SMTP_SECURE
 * not matching the port (465 = implicit TLS, 587 = STARTTLS).
 */
export function smtpConfig(env = process.env) {
  const user = clean(env.SMTP_USER);
  const pass = clean(env.SMTP_PASS).replace(/\s+/g, '');
  if (!user || !pass) return null;
  const port = Number(clean(env.SMTP_PORT)) || 587;
  const secure = port === 465 ? true : port === 587 || port === 2525 ? false : clean(env.SMTP_SECURE) === 'true';
  return { host: clean(env.SMTP_HOST) || 'in-v3.mailjet.com', port, secure, auth: { user, pass } };
}

// Misspelled names in the hosting dashboard are silently ignored by the app: say so in the logs.
const MISTAKES = { OPT_SECRET: 'OTP_SECRET', MAIL_FORM: 'MAIL_FROM' };
/** Sender address: MAIL_FROM, tolerating the MAIL_FORM typo, else Seatsense <SMTP_USER>. */
export const sender = (env = process.env) => clean(env.MAIL_FROM) || clean(env.MAIL_FORM) || `Seatsense <${clean(env.SMTP_USER)}>`;
for (const [wrong, right] of Object.entries(MISTAKES)) {
  if (process.env[wrong] && !process.env[right]) console.warn(`[mailer] ${wrong} is set but the app reads ${right}: rename it.`);
}

function getTransport() {
  const config = smtpConfig();
  if (!config) return null;
  // Fail in seconds, not at the platform's function timeout, so the user sees an error and can retry.
  transport ??= nodemailer.createTransport({ ...config, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
  return transport;
}

/** Sends { to, subject, text, html }. `devNote` is what the console shows when SMTP is not set. */
export async function sendMail({ to, subject, text, html, devNote }) {
  const smtp = getTransport();
  if (!smtp) {
    if (process.env.VERCEL) console.warn('SMTP_USER / SMTP_PASS are not set: OTP email was not delivered.');
    console.log(`\n[mailer] to ${to} · ${subject}\n[mailer] ${devNote ?? text}\n`);
    return { delivered: false };
  }
  try {
    const info = await smtp.sendMail({ from: sender(), to, subject, text, html });
    const [local = '', domain = ''] = String(to).split('@');
    console.log(`[mailer] accepted by SMTP for ${local.slice(0, 2)}***@${domain}: ${String(info.response ?? '').slice(0, 120)} | accepted=${info.accepted?.length ?? 0} rejected=${info.rejected?.length ?? 0}`);
  } catch (error) {
    const { host, port, secure } = smtpConfig();
    console.error(`[mailer] SMTP ${host}:${port} (secure=${secure}) failed: ${error.code ?? ''} ${error.responseCode ?? ''} ${error.message}`);
    if (error.responseCode === 535 || error.code === 'EAUTH') console.error('[mailer] hint: SMTP_USER must be the Mailjet API key and SMTP_PASS the Mailjet secret key.');
    if (error.responseCode === 550 || /sender|not (yet )?(validated|verified)/i.test(error.message)) console.error('[mailer] hint: MAIL_FROM must be a sender/domain validated in Mailjet.');
    throw error;
  }
  return { delivered: true };
}

export function sendOtpEmail(to, code, purpose, ttlMinutes) {
  return sendMail({ to, ...otpEmail(code, purpose, ttlMinutes), devNote: `OTP (${purpose}) = ${code}` });
}

/** Sent instead of a sign-up code when the mailbox already has an account. */
export function sendAccountExistsEmail(to) {
  return sendMail({ to, ...accountExistsEmail(), devNote: 'account already exists: no code sent' });
}
