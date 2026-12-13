import { BarChart3, Building2, ChevronLeft, Footprints, MonitorDot, MoreHorizontal, ScanLine, SlidersHorizontal, UserCog } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import { useNow } from '../hooks/useNow.js'
import Brand, { BrandMark } from './Brand.jsx'
import { isAdmin } from '../utils/roles.js'
import LanguageSwitch from './LanguageSwitch.jsx'
import UserMenu from './UserMenu.jsx'
import { t, locale } from '../i18n/index.js'

const NAV = [
  { to: '/admin', get label() { return t('ภาพรวมพื้นที่สด') }, get short() { return t('ภาพรวม') }, icon: MonitorDot, end: true },
  { to: '/admin/scan', get label() { return t('สแกนเช็กอิน') }, get short() { return t('สแกน') }, icon: ScanLine },
  { to: '/admin/patrol', get label() { return t('ตรวจพื้นที่') }, get short() { return t('ตรวจพื้นที่') }, icon: Footprints },
  { to: '/admin/spaces', get label() { return t('จัดการพื้นที่') }, get short() { return t('พื้นที่') }, icon: Building2, adminOnly: true },
  { to: '/admin/staff', get label() { return t('สิทธิ์เจ้าหน้าที่') }, get short() { return t('สิทธิ์') }, icon: UserCog, adminOnly: true },
  { to: '/admin/policies', get label() { return t('นโยบายการจอง') }, get short() { return t('นโยบาย') }, icon: SlidersHorizontal, adminOnly: true },
  { to: '/admin/analytics', get label() { return t('สถิติการใช้งาน') }, get short() { return t('สถิติ') }, icon: BarChart3 },
]
// Phone tab bar holds at most 5: the first 4 plus "More" when there are extra items.
const MAX_TABS = 5

const tabLink = ({ isActive }) =>
  `flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold no-underline ${isActive ? 'text-primary-ink' : 'text-ink-muted'}`

function MoreTab({ items }) {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const ref = useRef(null)
  const active = items.some((n) => pathname.startsWith(n.to))

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  return (
    <li ref={ref} className="relative flex">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="admin-more-menu"
        onClick={() => setOpen((v) => !v)}
        className={tabLink({ isActive: active || open })}
      >
        <MoreHorizontal className="size-[22px]" aria-hidden="true" />
        {t('เพิ่มเติม')}
      </button>
      {open && (
        <ul id="admin-more-menu" className="absolute right-2 bottom-[calc(100%+8px)] w-56 rounded-card border border-border bg-surface p-1 shadow-raised">
          {items.map((n) => (
            <li key={n.to}>
              <NavLink
                to={n.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-12 items-center gap-3 rounded-control px-3 text-[15px] font-medium no-underline ${
                    isActive ? 'bg-primary-soft text-primary-soft-ink' : 'text-ink hover:bg-surface-2'
                  }`
                }
              >
                <n.icon className="size-5 shrink-0" aria-hidden="true" />
                {n.label}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

function Clock() {
  const now = useNow(15_000)
  return (
    <span className="hidden text-sm font-medium text-ink-muted tabular sm:inline">
      {new Date(now).toLocaleString(locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })}
    </span>
  )
}

const railLink = ({ isActive }) =>
  `flex min-h-tap items-center gap-3 rounded-control px-3 text-[15px] font-medium no-underline transition-colors ${
    isActive ? 'bg-primary-soft text-primary-soft-ink' : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
  }`

/** Staff workspace shell: left rail on desktop, icon rail on tablet, bottom bar on phone. */
export default function AdminLayout() {
  const { user } = useAuth()
  const admin = isAdmin(user)
  const nav = NAV.filter((n) => !n.adminOnly || admin)
  const roleLabel = admin ? 'Admin' : 'Staff'
  const tabs = nav.length > MAX_TABS ? nav.slice(0, MAX_TABS - 1) : nav
  const extra = nav.length > MAX_TABS ? nav.slice(MAX_TABS - 1) : []
  return (
    <div className="flex min-h-dvh bg-canvas">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2">
        {t('ข้ามไปเนื้อหาหลัก')}
      </a>

      <aside className="sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-border bg-surface md:flex xl:w-60">
        <div className="flex h-topbar items-center px-4 xl:px-5">
          <NavLink to="/admin" aria-label={`seat.kmutt ${roleLabel}`} className="grid size-11 place-items-center rounded-control xl:hidden">
            <BrandMark />
          </NavLink>
          <span className="hidden xl:block"><Brand to="/admin" suffix={roleLabel} /></span>
        </div>
        <nav aria-label={t("เมนูเจ้าหน้าที่")} className="flex-1 px-3 py-4">
          <ul className="space-y-1">
            {nav.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} className={railLink} title={n.label}>
                  <n.icon className="size-5 shrink-0" aria-hidden="true" />
                  <span className="sr-only xl:not-sr-only">{n.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-border p-3">
          <NavLink to="/" className={railLink({ isActive: false })} title={t("กลับหน้านักศึกษา")}>
            <ChevronLeft className="size-5 shrink-0" aria-hidden="true" />
            <span className="sr-only xl:not-sr-only">{t('หน้านักศึกษา')}</span>
          </NavLink>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95">
          <div className="flex h-topbar items-center justify-between gap-2 px-3 sm:px-4 md:px-6">
            <span className="md:hidden"><Brand to="/admin" suffix={roleLabel} /></span>
            <p className="hidden items-center gap-2 text-sm text-ink-muted md:flex">
              <span className="size-2 rounded-full bg-crowd-low" aria-hidden="true" />
              {admin ? t('ผู้ดูแลระบบ · จัดการพื้นที่ สิทธิ์ และนโยบายได้') : t('เจ้าหน้าที่ · สแกนเช็กอินและดูแลพื้นที่')}
            </p>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <Clock />
              <LanguageSwitch />
              <UserMenu showAdminLink={false} />
            </div>
          </div>
        </header>
        <main id="admin-main" className="flex-1 px-4 py-6 pb-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom)+16px)] md:px-6 md:py-8 md:pb-8">
          <Outlet />
        </main>
      </div>

      <nav aria-label={t("เมนูเจ้าหน้าที่")} className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="grid h-tabbar" style={{ gridTemplateColumns: `repeat(${tabs.length + (extra.length ? 1 : 0)}, minmax(0, 1fr))` }}>
          {tabs.map((n) => (
            <li key={n.to} className="flex">
              <NavLink to={n.to} end={n.end} className={tabLink}>
                <n.icon className="size-[22px]" aria-hidden="true" />
                {n.short}
              </NavLink>
            </li>
          ))}
          {extra.length > 0 && <MoreTab items={extra} />}
        </ul>
      </nav>
    </div>
  )
}
