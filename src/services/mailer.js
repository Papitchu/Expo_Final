// Outgoing email (OTP codes). Gmail SMTP through Nodemailer when SMTP_USER and SMTP_PASS are set
// (use a Google App Password, not the account password). Without them, e.g. local development,
// the message is printed to the server console instead and counts as sent.
import nodemailer from 'nodemailer';

let transport = null;

function getTransport() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: (process.env.SMTP_SECURE ?? 'true') !== 'false',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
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
  await smtp.sendMail({ from: process.env.MAIL_FROM || `Seatsense <${process.env.SMTP_USER}>`, to, subject, text, html });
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
