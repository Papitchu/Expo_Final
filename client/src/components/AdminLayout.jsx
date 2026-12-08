import { BarChart3, Building2, ChevronLeft, Footprints, MonitorDot, ScanLine, SlidersHorizontal, UserCog } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import { useNow } from '../hooks/useNow.js'
import Brand, { BrandMark } from './Brand.jsx'
import { isAdmin } from '../utils/roles.js'
import UserMenu from './UserMenu.jsx'

const NAV = [
  { to: '/admin', label: 'Live Floor Monitor', short: 'Monitor', icon: MonitorDot, end: true },
  { to: '/admin/scan', label: 'สแกนเช็กอิน', short: 'สแกน', icon: ScanLine },
  { to: '/admin/patrol', label: 'Patrol', short: 'Patrol', icon: Footprints },
  { to: '/admin/spaces', label: 'จัดการพื้นที่', short: 'พื้นที่', icon: Building2, adminOnly: true },
  { to: '/admin/staff', label: 'สิทธิ์เจ้าหน้าที่', short: 'Staff', icon: UserCog, adminOnly: true },
  { to: '/admin/policies', label: 'Policies', short: 'Policies', icon: SlidersHorizontal, adminOnly: true },
  { to: '/admin/analytics', label: 'Analytics', short: 'Analytics', icon: BarChart3 },
]

function Clock() {
  const now = useNow(15_000)
  return (
    <span className="hidden text-sm font-medium text-ink-muted tabular sm:inline">
      {new Date(now).toLocaleString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })}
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
  const nav = NAV.filter((n) => !n.adminOnly || isAdmin(user))
  return (
    <div className="flex min-h-dvh bg-canvas">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2">
        ข้ามไปเนื้อหาหลัก
      </a>

      <aside className="sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-border bg-surface md:flex xl:w-60">
        <div className="flex h-topbar items-center px-4 xl:px-5">
          <NavLink to="/admin" aria-label="seat.kmutt Staff" className="grid size-11 place-items-center rounded-control xl:hidden">
            <BrandMark />
          </NavLink>
          <span className="hidden xl:block"><Brand to="/admin" suffix="Staff" /></span>
        </div>
        <nav aria-label="เมนูเจ้าหน้าที่" className="flex-1 px-3 py-4">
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
          <NavLink to="/" className={railLink({ isActive: false })} title="กลับหน้านักศึกษา">
            <ChevronLeft className="size-5 shrink-0" aria-hidden="true" />
            <span className="sr-only xl:not-sr-only">หน้านักศึกษา</span>
          </NavLink>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95">
          <div className="flex h-topbar items-center justify-between gap-3 px-4 md:px-6">
            <span className="md:hidden"><Brand to="/admin" suffix="Staff" /></span>
            <p className="hidden items-center gap-2 text-sm text-ink-muted md:flex">
              <span className="size-2 rounded-full bg-crowd-low" aria-hidden="true" /> พื้นที่เจ้าหน้าที่
            </p>
            <div className="flex items-center gap-2">
              <Clock />
              <UserMenu showAdminLink={false} />
            </div>
          </div>
        </header>
        <main id="admin-main" className="flex-1 px-4 py-6 pb-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom)+16px)] md:px-6 md:py-8 md:pb-8">
          <Outlet />
        </main>
      </div>

      <nav aria-label="เมนูเจ้าหน้าที่" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="grid h-tabbar" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map((n) => (
            <li key={n.to} className="flex">
              <NavLink
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold no-underline ${isActive ? 'text-primary-ink' : 'text-ink-muted'}`
                }
              >
                <n.icon className="size-[22px]" aria-hidden="true" />
                {n.short}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
