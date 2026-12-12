// OTP / notice emails: table-based HTML (works in Outlook/Gmail/mobile) plus a plain-text twin.
const BRAND = '#F37021';
const BRAND_DARK = '#C2410C';
const INK = '#09090B';
const MUTED = '#52525B';

export const OTP_COPY = {
  register: {
    label: 'สมัครสมาชิก · Sign Up',
    subject: 'รหัสยืนยันอีเมล Seatsense',
    heading: 'ยืนยันอีเมลของคุณ',
    intro: 'ใช้รหัสด้านล่างเพื่อยืนยันอีเมลและสร้างบัญชี Seatsense',
  },
  reset_password: {
    label: 'ตั้งรหัสผ่านใหม่ · Password Reset',
    subject: 'รหัสตั้งรหัสผ่านใหม่ Seatsense',
    heading: 'ตั้งรหัสผ่านใหม่',
    intro: 'ใช้รหัสด้านล่างเพื่อตั้งรหัสผ่านใหม่ของบัญชี Seatsense',
  },
};

const FONT = "'Segoe UI',Tahoma,'Noto Sans Thai','Sarabun',Helvetica,Arial,sans-serif";

function shell({ preheader, label, heading, body }) {
  return `<!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${heading}</title>
<style>@media (max-width:480px){.card{padding:24px 20px !important}.code{font-size:32px !important;letter-spacing:6px !important}}</style></head>
<body style="margin:0;padding:0;background:#FFF7ED;font-family:${FONT};color:${INK}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF7ED"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="background:${BRAND};border-radius:16px 16px 0 0;padding:20px 32px;font-size:20px;font-weight:700;color:#FFFFFF;letter-spacing:.2px">Seatsense <span style="font-weight:400;opacity:.9;font-size:13px">· KMUTT</span></td></tr>
<tr><td class="card" style="background:#FFFFFF;border-radius:0 0 16px 16px;padding:32px;border:1px solid #FED7AA;border-top:0">
<p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${BRAND_DARK}">${label}</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:${INK}">${heading}</h1>
${body}
</td></tr>
<tr><td style="padding:16px 8px;text-align:center;font-size:12px;line-height:1.6;color:${MUTED}">อีเมลอัตโนมัติจาก Seatsense · ระบบจองที่นั่ง KMUTT — กรุณาอย่าตอบกลับ</td></tr>
</table></td></tr></table></body></html>`;
}

export function otpEmail(code, purpose, ttlMinutes) {
  const c = OTP_COPY[purpose];
  const html = shell({
    preheader: `รหัสของคุณคือ ${code} (ใช้ได้ ${ttlMinutes} นาที)`,
    label: c.label,
    heading: c.heading,
    body: `<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:${MUTED}">${c.intro}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#FFF7ED;border:2px solid ${BRAND};border-radius:12px;padding:20px 8px">
<div class="code" style="font-family:'SFMono-Regular',Consolas,'Courier New',monospace;font-size:38px;font-weight:700;letter-spacing:10px;color:${INK};padding-left:10px">${code}</div></td></tr></table>
<p style="margin:16px 0 0;font-size:14px;line-height:1.6;color:${INK}">⏱ รหัสใช้ได้ <strong>${ttlMinutes} นาที</strong> และใช้ได้ครั้งเดียว</p>
<p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #F4F4F5;font-size:13px;line-height:1.6;color:${MUTED}">🔒 อย่าแชร์รหัสนี้กับใคร เจ้าหน้าที่ Seatsense จะไม่ขอรหัสจากคุณ หากคุณไม่ได้ขอรหัสนี้ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย</p>`,
  });
  const text = `Seatsense · ${c.label}\n\n${c.heading}\n${c.intro}\n\nรหัสของคุณ: ${code}\n\nรหัสใช้ได้ ${ttlMinutes} นาที และใช้ได้ครั้งเดียว\n\nอย่าแชร์รหัสนี้กับใคร เจ้าหน้าที่ Seatsense จะไม่ขอรหัสจากคุณ\nหากคุณไม่ได้ขอรหัสนี้ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย\n\n— Seatsense · KMUTT`;
  return { subject: c.subject, html, text };
}

export function accountExistsEmail() {
  const html = shell({
    preheader: 'อีเมลนี้มีบัญชี Seatsense อยู่แล้ว',
    label: 'สมัครสมาชิก · Sign Up',
    heading: 'มีบัญชี Seatsense อยู่แล้ว',
    body: `<p style="margin:0;font-size:15px;line-height:1.6;color:${MUTED}">มีคนพยายามสร้างบัญชีด้วยอีเมลนี้ แต่อีเมลนี้มีบัญชีอยู่แล้ว เข้าสู่ระบบได้เลย หรือใช้ “ลืมรหัสผ่าน” ในหน้าเข้าสู่ระบบหากจำรหัสผ่านไม่ได้</p>
<p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #F4F4F5;font-size:13px;line-height:1.6;color:${MUTED}">🔒 หากไม่ใช่คุณ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย</p>`,
  });
  const text = 'Seatsense · มีบัญชีอยู่แล้ว\n\nมีคนพยายามสร้างบัญชี Seatsense ด้วยอีเมลนี้ แต่อีเมลนี้มีบัญชีอยู่แล้ว\nเข้าสู่ระบบได้เลย หรือใช้ "ลืมรหัสผ่าน" ในหน้าเข้าสู่ระบบหากจำรหัสผ่านไม่ได้\nหากไม่ใช่คุณ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย';
  return { subject: 'มีบัญชี Seatsense อยู่แล้ว', html, text };
}
