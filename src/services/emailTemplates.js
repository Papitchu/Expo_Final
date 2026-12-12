// OTP / notice emails: table-based HTML (works in Outlook/Gmail/mobile) plus a plain-text twin.
const BRAND = '#F37021';
const BRAND_DARK = '#C2410C';
const INK = '#09090B';
const MUTED = '#52525B';
const CANVAS = '#F8FAFC';
const BORDER = '#CBD5E1';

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

function formatBangkokExpiry(ttlMinutes) {
  const minutes = Number(ttlMinutes) || 10;
  const expiryDate = new Date(Date.now() + minutes * 60 * 1000);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(expiryDate);
}

function shell({ preheader, label, heading, body }) {
  return `<!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${heading}</title>
<style>@media (max-width:480px){.card{padding:24px 20px !important}.code{font-size:28px !important;letter-spacing:6px !important}}</style></head>
<body style="margin:0;padding:0;background:${CANVAS};font-family:${FONT};color:${INK}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CANVAS}"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border:1px solid ${BORDER};border-radius:12px;overflow:hidden">
<tr><td style="height:4px;background:${BRAND_DARK};font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:24px 32px 20px;border-bottom:1px solid #E2E8F0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="38" height="38" align="center" valign="middle" style="background:${BRAND};border-radius:8px;color:${INK};font-size:21px;font-weight:800;line-height:38px;text-align:center">S</td>
<td style="padding-left:12px;vertical-align:middle">
<div style="font-size:18px;font-weight:700;line-height:1.25;color:${INK}">Seatsense</div>
<div style="font-size:13px;font-weight:400;line-height:1.35;color:${MUTED};margin-top:2px">KMUTT Study Space Booking</div>
</td>
</tr></table>
</td></tr>
<tr><td class="card" style="padding:32px">
<p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:${BRAND_DARK}">${label}</p>
<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:${INK}">${heading}</h1>
${body}
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:20px 8px 0;text-align:center;font-size:12px;font-weight:500;line-height:1.6;color:${MUTED}">Seatsense.KMUTT</td></tr>
</table>
</td></tr></table></body></html>`;
}

export function otpEmail(code, purpose, ttlMinutes) {
  const c = OTP_COPY[purpose] ?? OTP_COPY.register;
  const expiresAtText = formatBangkokExpiry(ttlMinutes);
  const html = shell({
    preheader: `รหัสของคุณคือ ${code} (ใช้ได้ ${ttlMinutes} นาที · หมดอายุเวลา ${expiresAtText} น.)`,
    label: c.label,
    heading: c.heading,
    body: `<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:${MUTED}">${c.intro}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#FFF7ED;border:1.5px solid ${BRAND_DARK};border-radius:10px;padding:18px 8px">
<div class="code" style="font-family:'SFMono-Regular',Consolas,'Courier New',monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:${BRAND_DARK};padding-left:8px">${code}</div></td></tr></table>
<p style="margin:14px 0 0;text-align:center;font-size:13px;line-height:1.6;color:${MUTED}">รหัสใช้ได้ <strong>${ttlMinutes} นาที</strong> (หมดอายุเวลา ${expiresAtText} น.) และใช้ได้ครั้งเดียว</p>
<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #F4F4F5;font-size:13px;line-height:1.6;color:${MUTED}">อย่าแชร์รหัสนี้กับใคร เจ้าหน้าที่ Seatsense จะไม่ขอรหัสจากคุณ หากคุณไม่ได้ขอรหัสนี้ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย</p>`,
  });
  const text = `Seatsense · ${c.label}\n\n${c.heading}\n${c.intro}\n\nรหัสของคุณ: ${code}\n\nรหัสใช้ได้ ${ttlMinutes} นาที (หมดอายุเวลา ${expiresAtText} น.) และใช้ได้ครั้งเดียว\n\nอย่าแชร์รหัสนี้กับใคร เจ้าหน้าที่ Seatsense จะไม่ขอรหัสจากคุณ\nหากคุณไม่ได้ขอรหัสนี้ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย\n\nSeatsense.KMUTT`;
  return { subject: c.subject, html, text };
}

export function accountExistsEmail() {
  const html = shell({
    preheader: 'อีเมลนี้มีบัญชี Seatsense อยู่แล้ว',
    label: 'สมัครสมาชิก · Sign Up',
    heading: 'มีบัญชี Seatsense อยู่แล้ว',
    body: `<p style="margin:0;font-size:15px;line-height:1.6;color:${MUTED}">มีคนพยายามสร้างบัญชีด้วยอีเมลนี้ แต่อีเมลนี้มีบัญชีอยู่แล้ว เข้าสู่ระบบได้เลย หรือใช้ “ลืมรหัสผ่าน” ในหน้าเข้าสู่ระบบหากจำรหัสผ่านไม่ได้</p>
<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #F4F4F5;font-size:13px;line-height:1.6;color:${MUTED}">หากไม่ใช่คุณ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย</p>`,
  });
  const text = 'Seatsense · มีบัญชีอยู่แล้ว\n\nมีคนพยายามสร้างบัญชี Seatsense ด้วยอีเมลนี้ แต่อีเมลนี้มีบัญชีอยู่แล้ว\nเข้าสู่ระบบได้เลย หรือใช้ "ลืมรหัสผ่าน" ในหน้าเข้าสู่ระบบหากจำรหัสผ่านไม่ได้\nหากไม่ใช่คุณ ไม่ต้องทำอะไร บัญชีของคุณยังปลอดภัย\n\nSeatsense.KMUTT';
  return { subject: 'มีบัญชี Seatsense อยู่แล้ว', html, text };
}
