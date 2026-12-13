// Two-column layout shared by sign-in, sign-up and password reset: brand story on large screens,
// the form column everywhere.
import { CalendarCheck, Map, QrCode } from 'lucide-react'
import Brand from '../Brand.jsx'
import { CrowdGlyph } from '../CrowdBadge.jsx'
import LanguageSwitch from '../LanguageSwitch.jsx'
import { t } from '../../i18n/index.js'

const POINTS = [
  { icon: Map, get title() { return t('ดูความหนาแน่นแบบเรียลไทม์') }, get body() { return t('เตรียมพร้อมก่อนออกเดินทาง') } },
  { icon: CalendarCheck, get title() { return t('เลือกที่นั่งตามที่ต้องการ') }, get body() { return t('ปลั๊กไฟ WIFI หรือห้องประชุม') } },
  { icon: QrCode, get title() { return t('เช็กอินด้วย QR CODE') }, get body() { return t('ชวนเพื่อนจองห้องประชุมได้ในไม่กี่วินาที') } },
]

function PreviewCard() {
  const rows = [
    [t('หอสมุด'), 'low', t('ว่าง • 32%')],
    [t('อาคารเรียนรวม 2'), 'moderate', t('ปานกลาง • 64%')],
    ['Learning Exchange', 'high', t('หนาแน่น • 88%')],
  ]
  return (
    <div aria-hidden="true" className="card w-full max-w-sm p-4 text-ink">
      <p className="mb-3 text-sm font-semibold">{t('ตอนนี้ที่ไหนยังว่าง?')}</p>
      <ul className="space-y-2">
        {rows.map(([name, level, text]) => (
          <li key={name} className="flex items-center justify-between gap-3 rounded-control bg-surface-2 px-3 py-2.5">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
              <CrowdGlyph level={level} size={12} /> {text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function AuthShell({ title, description, children, footer }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section aria-label={t("แนะนำบริการ")} className="relative hidden flex-col justify-between overflow-hidden bg-[#1C1917] p-10 text-[#F5F5F4] lg:flex xl:p-14">
        <div aria-hidden="true" className="absolute -top-40 -right-40 size-[520px] rounded-full bg-brand opacity-20" />
        <div aria-hidden="true" className="absolute -bottom-52 -left-24 size-[420px] rounded-full bg-brand opacity-10" />
        <div className="relative">
          <Brand to="/login" inverted />
        </div>
        <div className="relative space-y-8">
          <div className="space-y-3">
            <p className="text-sm font-semibold text-[#FDBA74]">{t('พื้นที่อ่านหนังสือ KMUTT บางมด')}</p>
            <h1 className="max-w-md text-[44px] leading-[56px] font-bold tracking-[-0.01em]">{t('หาที่นั่งที่ใช่ แล้วกดจองเลย')}</h1>
          </div>
          <ul className="max-w-md space-y-4">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-control bg-white/10 text-[#FDBA74]">
                  <p.icon className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">{p.title}</span>
                  <span className="block text-sm text-[#A8A29E]">{p.body}</span>
                </span>
              </li>
            ))}
          </ul>
          <PreviewCard />
        </div>
        <p className="relative text-sm text-[#A8A29E]">{t('สำหรับนักศึกษาและบุคลากร KMUTT')}</p>
      </section>

      <section className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-[420px] space-y-8">
          <div className="flex items-center justify-between gap-4">
            <span className="lg:hidden"><Brand to="/login" /></span>
            <LanguageSwitch className="ml-auto" />
          </div>
          <div className="space-y-2">
            <h1 className="text-h1 font-bold tracking-[-0.01em]">{title}</h1>
            {description && <p className="text-ink-muted">{description}</p>}
          </div>
          {children}
          {footer}
        </div>
      </section>
    </main>
  )
}
