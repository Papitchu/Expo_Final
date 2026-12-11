// Outgoing email (OTP codes). Gmail SMTP through Nodemailer when SMTP_USER and SMTP_PASS are set
// (use a Google App Password, not the account password). Without them, e.g. local development,
// the message is printed to the server console instead and counts as sent.
import nodemailer from 'nodemailer';

let transport = null;

const clean = (value) => String(value ?? '').trim().replace(/^["']|["']$/g, '');

/**
 * SMTP settings from the environment, forgiving of common mistakes in dashboard values:
 * stray spaces/quotes, a Google App Password pasted with its display spaces, and SMTP_SECURE
 * not matching the port (465 = implicit TLS, 587 = STARTTLS).
 */
export function smtpConfig(env = process.env) {
  const user = clean(env.SMTP_USER);
  const pass = clean(env.SMTP_PASS).replace(/\s+/g, '');
  if (!user || !pass) return null;
  const port = Number(clean(env.SMTP_PORT)) || 465;
  const secure = port === 465 ? true : port === 587 ? false : clean(env.SMTP_SECURE) !== 'false';
  return { host: clean(env.SMTP_HOST) || 'smtp.gmail.com', port, secure, auth: { user, pass } };
}

// Misspelled names in the hosting dashboard are silently ignored by the app: say so in the logs.
const MISTAKES = { OPT_SECRET: 'OTP_SECRET', MAIL_FORM: 'MAIL_FROM' };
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
    await smtp.sendMail({ from: clean(process.env.MAIL_FROM) || `Seatsense <${clean(process.env.SMTP_USER)}>`, to, subject, text, html });
  } catch (error) {
    const { host, port, secure } = smtpConfig();
    console.error(`[mailer] SMTP ${host}:${port} (secure=${secure}) failed: ${error.code ?? ''} ${error.message}`);
    throw error;
  }
  return { delivered: true };
}

const PURPOSE_TEXT = {
  register: { subject: 'รหัสยืนยันอีเมล Seatsense', intro: 'รหัสยืนยันสำหรับสร้างบัญชี Seatsense ของคุณคือ' },
  reset_password: { subject: 'รหัสตั้งรหัสผ่านใหม่ Seatsense', intro: 'รหัสสำหรับตั้งรหัสผ่านใหม่ของบัญชี Seatsense คือ' },
};

export function sendOtpEmail(to, code, purpose, ttlMinutes) {
  const { subject, intro } = PURPOSE_TEXT[purpose];
  const text = `${intro} ${code}\n\nรหัสใช้ได้ ${ttlMinutes} นาที และใช้ได้ครั้งเดียว\nหากคุณไม่ได้ขอรหัสนี้ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย`;
  const html = `<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.6;color:#09090B">
<p>${intro}</p>
<p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:16px 0">${code}</p>
<p>รหัสใช้ได้ ${ttlMinutes} นาที และใช้ได้ครั้งเดียว</p>
<p style="color:#52525B">หากคุณไม่ได้ขอรหัสนี้ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย</p></div>`;
  return sendMail({ to, subject, text, html, devNote: `OTP (${purpose}) = ${code}` });
}

/** Sent instead of a sign-up code when the mailbox already has an account. */
export function sendAccountExistsEmail(to) {
  return sendMail({
    to,
    subject: 'มีบัญชี Seatsense อยู่แล้ว',
    text: 'มีคนพยายามสร้างบัญชี Seatsense ด้วยอีเมลนี้ แต่อีเมลนี้มีบัญชีอยู่แล้ว\nเข้าสู่ระบบได้เลย หรือใช้ "ลืมรหัสผ่าน" ในหน้าเข้าสู่ระบบหากจำรหัสผ่านไม่ได้',
    devNote: 'account already exists: no code sent',
  });
}
