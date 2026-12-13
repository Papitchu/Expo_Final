import { MailPlus, ShieldCheck, Trash2, UserCog, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../../components/ui.jsx'
import * as adminApi from '../../services/admin.js'
import { devEvent } from '../../utils/devMonitor.js'
import { KMUTT_EMAIL_DOMAIN, isKmuttEmail } from '../../utils/email.js'
import { t, locale } from '../../i18n/index.js'

const SOURCE = {
  portal: { get label() { return t('เพิ่มจากหน้านี้') }, tone: 'primary' },
  settings: { get label() { return t('จากการตั้งค่า') }, tone: 'neutral' },
  database: { get label() { return t('ตั้งในฐานข้อมูล') }, tone: 'warning' },
}

function formatAdded(entry) {
  if (!entry.addedAt) return null
  const when = new Date(entry.addedAt).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: '2-digit' })
  return entry.addedBy ? t`เพิ่มเมื่อ ${when} โดย ${entry.addedBy}` : t`เพิ่มเมื่อ ${when}`
}

/** Admin-only: who may scan check-in QR codes (Staff), kept in the staff_emails table. */
export default function ManageStaffPage() {
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [email, setEmail] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(null)
  const [removeError, setRemoveError] = useState('')
  const [flash, setFlash] = useState('')

  const refresh = useCallback(
    () =>
      adminApi.listStaff().then(
        (d) => {
          setData(d)
          setLoadError('')
        },
        (err) => setLoadError(err.message),
      ),
    [],
  )
  useEffect(() => {
    refresh()
  }, [refresh])
  useEffect(() => {
    if (!flash) return undefined
    const timer = setTimeout(() => setFlash(''), 4000)
    return () => clearTimeout(timer)
  }, [flash])

  async function add(event) {
    event.preventDefault()
    const value = email.trim().toLowerCase()
    if (!isKmuttEmail(value)) return setFormError(t`ใช้ได้เฉพาะอีเมล @${KMUTT_EMAIL_DOMAIN} เท่านั้น`)
    setBusy(true)
    setFormError('')
    try {
      await adminApi.addStaff(value)
      devEvent('action', 'Staff email added', { email: value })
      setEmail('')
      setFlash(t`ให้สิทธิ์เจ้าหน้าที่แก่ ${value} แล้ว · มีผลในคำขอถัดไปของผู้ใช้ ไม่ต้องออกจากระบบ`)
      await refresh()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function confirmRemove() {
    setBusy(true)
    setRemoveError('')
    try {
      await adminApi.removeStaff(removing.email)
      devEvent('action', 'Staff email removed', { email: removing.email })
      setFlash(t`นำสิทธิ์เจ้าหน้าที่ของ ${removing.email} ออกแล้ว`)
      setRemoving(null)
      await refresh()
    } catch (err) {
      setRemoveError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const staff = data?.staff ?? []
  const admins = staff.filter((s) => s.role === 'admin')
  const staffOnly = staff.filter((s) => s.role !== 'admin')

  const row = (s) => {
    const source = SOURCE[s.source] ?? SOURCE.database
    const isMe = s.email === data?.me
    const removable = s.role !== 'admin' && !s.inSettings && !isMe
    return (
      <li key={s.email} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
        <div className="min-w-0 flex-1">
          <p className="break-all font-medium">
            {s.email} {isMe && <span className="text-sm font-normal text-ink-muted">{t('(คุณ)')}</span>}
          </p>
          <p className="text-sm text-ink-muted">
            {s.hasSignedIn ? t`เข้าใช้ในชื่อ ${s.name}` : t('ยังไม่เคยเข้าสู่ระบบ · ได้สิทธิ์ทันทีเมื่อเข้าครั้งแรก')}
            {formatAdded(s) && ` · ${formatAdded(s)}`}
          </p>
        </div>
        <Badge tone={source.tone}>{source.label}</Badge>
        {removable ? (
          <Button variant="secondary" icon={Trash2} className="px-3" onClick={() => { setRemoveError(''); setRemoving(s) }} aria-label={t`นำสิทธิ์ของ ${s.email} ออก`}>
            <span className="hidden sm:inline">{t('นำออก')}</span>
          </Button>
        ) : (
          <span className="w-[92px] text-right text-xs text-ink-subtle" title={s.inSettings ? t('แก้ที่ STAFF_EMAILS / ADMIN_EMAILS') : undefined}>
            {isMe ? t('บัญชีของคุณ') : s.inSettings ? t('แก้ในการตั้งค่า') : t('ผู้ดูแลระบบ')}
          </span>
        )}
      </li>
    )
  }

  return (
    <div className="mx-auto max-w-[960px] space-y-6">
      <PageHeader
        title={t("สิทธิ์เจ้าหน้าที่")}
        description={t("อีเมลที่ใส่ไว้ที่นี่เข้าสู่ระบบเป็นเจ้าหน้าที่ สแกน QR เช็กอินและนับจำนวนคนได้ (จัดการพื้นที่ได้เฉพาะผู้ดูแลระบบ)")}
      />
      <p role="status" aria-live="polite" className={flash ? 'rounded-control bg-crowd-low-soft px-4 py-3 text-sm font-medium text-crowd-low-ink' : 'sr-only'}>
        {flash}
      </p>

      <Card className="p-5">
        <form onSubmit={add} noValidate className="space-y-2">
          <label htmlFor="staff-email" className="text-sm font-medium">{t('เพิ่มอีเมลเจ้าหน้าที่')}</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="staff-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setFormError('')
              }}
              placeholder={`name@${KMUTT_EMAIL_DOMAIN}`}
              aria-invalid={Boolean(formError)}
              aria-describedby="staff-email-help"
              className="min-h-tap min-w-0 flex-1 rounded-control border border-border-input bg-surface px-3 text-[15px] focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            />
            <Button type="submit" icon={MailPlus} busy={busy && !removing} disabled={!email.trim()}>{t('ให้สิทธิ์')}</Button>
          </div>
          <p id="staff-email-help" className={`text-sm ${formError ? 'text-danger' : 'text-ink-subtle'}`} role={formError ? 'alert' : undefined}>
            {formError || t`เฉพาะอีเมล @${KMUTT_EMAIL_DOMAIN} · ถ้าบัญชีนี้เคยเข้าระบบแล้ว สิทธิ์มีผลทันที`}
          </p>
        </form>
      </Card>

      {loadError && <ErrorState message={loadError} onRetry={refresh} />}
      {!data && !loadError && <Skeleton className="h-64" />}

      {data && (
        <div className="grid gap-6">
          <Card className="p-5">
            <h2 className="mb-1 flex items-center gap-2 text-h3 font-semibold">
              <UserCog className="size-5 text-ink-muted" aria-hidden="true" /> {t('เจ้าหน้าที่')} <span className="text-ink-muted tabular">{staffOnly.length}</span>
            </h2>
            {staffOnly.length ? (
              <ul className="divide-y divide-border">{staffOnly.map(row)}</ul>
            ) : (
              <EmptyState icon={Users} title={t("ยังไม่มีเจ้าหน้าที่")}>{t('เพิ่มอีเมลด้านบนเพื่อให้สิทธิ์สแกนเช็กอิน')}</EmptyState>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-1 flex items-center gap-2 text-h3 font-semibold">
              <ShieldCheck className="size-5 text-ink-muted" aria-hidden="true" /> {t('ผู้ดูแลระบบ')} <span className="text-ink-muted tabular">{admins.length}</span>
            </h2>
            <p className="text-sm text-ink-muted">{t('ผู้ดูแลระบบกำหนดผ่าน ADMIN_EMAILS ในการตั้งค่าเซิร์ฟเวอร์ (.env หรือ Vercel) จึงเปลี่ยนจากหน้านี้ไม่ได้')}</p>
            <ul className="divide-y divide-border">{admins.map(row)}</ul>
          </Card>
        </div>
      )}

      {removing && (
        <ConfirmDialog
          title={t("นำสิทธิ์เจ้าหน้าที่ออก?")}
          confirmLabel={t("นำสิทธิ์ออก")}
          busy={busy}
          onConfirm={confirmRemove}
          onClose={() => setRemoving(null)}
        >
          <p><strong className="text-ink">{removing.email}</strong> {t('จะกลับเป็นนักศึกษาทันที และสแกนเช็กอินไม่ได้อีก')}</p>
          {removeError && <p role="alert" className="text-danger">{removeError}</p>}
        </ConfirmDialog>
      )}
    </div>
  )
}
