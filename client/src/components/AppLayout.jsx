import { CalendarCheck, Map, Armchair, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import { BookingsContext, CreditContext } from '../context/bookings.js'
import { isStaff } from '../utils/roles.js'
import { usePolling } from '../hooks/usePolling.js'
import { getCredit, useCreditEnabled } from '../services/features.js'
import { myBookings } from '../services/bookings.js'
import Brand from './Brand.jsx'
import UserMenu from './UserMenu.jsx'
import LanguageSwitch from './LanguageSwitch.jsx'
import { t } from '../i18n/index.js'

const NAV = [
  { to: '/', get label() { return t('หน้าหลัก') }, icon: Map, end: true },
  { to: '/book', get label() { return t('จองที่นั่ง') }, icon: Armchair },
  { to: '/my-bookings', get label() { return t('การจองของฉัน') }, icon: CalendarCheck },
]
// Staff and admins get their workspace as a first-class tab instead of a menu item.
const STAFF_ITEM = { to: '/admin', get label() { return t('เจ้าหน้าที่') }, icon: ShieldCheck }

function useScrolled() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return scrolled
}

function CreditChip({ score }) {
  return (
    <Link
      to="/my-bookings#credit"
      className="hidden min-h-10 items-center gap-2 rounded-pill border border-border-strong bg-surface px-3.5 text-sm font-medium text-ink-muted no-underline transition-colors hover:bg-surface-2 hover:text-ink lg:inline-flex"
      aria-label={t`คะแนนเครดิต ${score} จาก 100`}
    >
      <span className="text-ink-subtle">{t('เครดิต')}</span>
      <span className="tabular text-base font-bold text-ink">{score}</span>
    </Link>
  )
}

export default function AppLayout() {
  const { user } = useAuth()
  const nav = isStaff(user) ? [...NAV, STAFF_ITEM] : NAV
  const scrolled = useScrolled()
  const bookings = usePolling(myBookings, 30_000)
  // Credit score from the server, refetched when a booking changes; skipped while switched off.
  const creditOn = useCreditEnabled()
  const creditKey = creditOn ? (bookings.data ?? []).map((b) => `${b.id}:${b.status}`).join() : 'off'
  const creditQuery = usePolling(() => (creditOn ? getCredit() : Promise.resolve(null)), 0, creditKey)
  const credit = creditOn ? creditQuery.data : null

  return (
    <BookingsContext.Provider value={bookings}>
      <CreditContext.Provider value={{ enabled: creditOn, credit }}>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:shadow-raised"
        >
          {t('ข้ามไปเนื้อหาหลัก')}
        </a>

        <header
          className={`sticky top-0 z-30 border-b border-border bg-canvas/90 backdrop-blur-md transition-shadow ${
            scrolled ? 'shadow-raised' : ''
          }`}
        >
          <div className="mx-auto flex h-topbar max-w-content items-center justify-between gap-4 px-4 md:px-6 xl:px-8">
            <Brand />

            <nav aria-label={t("เมนูหลัก")} className="hidden md:block">
              <ul className="flex items-center gap-1">
                {nav.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `inline-flex min-h-10 items-center gap-2 rounded-pill px-4 text-[15px] font-medium no-underline transition-colors ${
                          isActive ? 'bg-ink font-semibold text-canvas' : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
                        }`
                      }
                    >
                      <item.icon className="size-[18px]" aria-hidden="true" />
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="flex items-center gap-1.5">
              <LanguageSwitch />
              {credit && <CreditChip score={credit.score} />}
              <UserMenu />
            </div>
          </div>
        </header>

        <main id="main" className="flex-1 pb-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom)+16px)] md:pb-0">
          <Outlet />
        </main>

        <footer className="hidden border-t border-border md:block">
          <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-2 px-6 py-6 text-sm text-ink-subtle xl:px-8">
            <span>{t('Seatsense · พื้นที่อ่านหนังสือและทำงาน KMUTT บางมด')}</span>
            <span>{t('เวลาทั้งหมดเป็นเวลาประเทศไทย (UTC+7)')}</span>
          </div>
        </footer>

        <nav
          aria-label={t("เมนูหลัก")}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          <ul className="grid h-tabbar" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
            {nav.map((item) => (
              <li key={item.to} className="flex">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold no-underline transition-colors ${
                      isActive
                        ? 'text-primary-ink before:absolute before:inset-x-7 before:top-0 before:h-[3px] before:rounded-b-full before:bg-brand'
                        : 'text-ink-muted'
                    }`
                  }
                >
                  <item.icon className="size-[22px]" aria-hidden="true" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      </CreditContext.Provider>
    </BookingsContext.Provider>
  )
}
