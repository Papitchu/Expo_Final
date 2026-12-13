import { ArrowRight, Map, QrCode, Armchair } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BrandMark } from '../components/Brand.jsx'
import { Button } from '../components/ui.jsx'
import LanguageSwitch from '../components/LanguageSwitch.jsx'
import { t } from '../i18n/index.js'

const STEPS = [
  { icon: Map, get title() { return t('ดูว่าที่ไหนยังว่าง') }, get body() { return t('แผนที่บางมดแสดงความหนาแน่นของแต่ละอาคารแบบสด ด้วยสัญลักษณ์ สี และเปอร์เซ็นต์') } },
  { icon: Armchair, get title() { return t('เลือกที่นั่งที่ใช่') }, get body() { return t('เลือกวันและเวลา โซน แล้วเลือกที่นั่งจากผังตามปลั๊กไฟ ริมหน้าต่าง หรือแบบโต๊ะ') } },
  { icon: QrCode, get title() { return t('เช็กอินและใช้ให้คุ้ม') }, get body() { return t('เช็กอินด้วย QR เมื่อถึงเวลา ออกไปพักได้ด้วย Break Pass ห้องประชุมชวนเพื่อนสแกนเข้าร่วม') } },
]

export default function OnboardingPage() {
  const [index, setIndex] = useState(0)
  const navigate = useNavigate()
  const step = STEPS[index]
  const last = index === STEPS.length - 1

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="card w-full max-w-md space-y-8 p-6 md:p-8">
        <div className="flex items-center justify-between">
          <BrandMark />
          <LanguageSwitch className="ml-auto mr-1" />
          <Link to="/login" className="inline-flex min-h-tap items-center px-2 text-sm font-medium text-ink-muted hover:text-ink">{t('ข้าม')}</Link>
        </div>
        <div className="space-y-4" aria-live="polite">
          <span className="grid size-14 place-items-center rounded-card bg-primary-soft text-primary-soft-ink">
            <step.icon className="size-7" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-primary-ink">{t('ขั้นที่ {0} จาก {1}', index + 1, STEPS.length)}</p>
          <h1 className="text-h1 font-bold">{step.title}</h1>
          <p className="text-ink-muted">{step.body}</p>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex gap-1.5" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span key={s.title} className={`h-2 rounded-full transition-[width,background-color] ${i === index ? 'w-6 bg-brand' : 'w-2 bg-border-strong'}`} />
            ))}
          </div>
          <Button onClick={() => (last ? navigate('/login') : setIndex(index + 1))}>
            {last ? t('เริ่มต้นใช้งาน') : t('ถัดไป')} <ArrowRight className="size-[18px]" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </main>
  )
}
