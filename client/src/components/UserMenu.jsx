import { LayoutDashboard, LogOut, Moon, Sun } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import { useTheme } from '../hooks/useTheme.js'
import { isStaff } from '../utils/roles.js'

function initials(user) {
  const base = user?.name || user?.email || '?'
  return base.slice(0, 2).toUpperCase()
}

/** Avatar button + popover: account, theme, staff workspace, sign out. */
export default function UserMenu({ showAdminLink = true }) {
  const { user, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => !boxRef.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const item =
    'flex min-h-tap w-full items-center gap-3 rounded-[8px] px-3 text-left text-[15px] text-ink no-underline transition-colors hover:bg-surface-2'

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="บัญชีของฉัน"
        onClick={() => setOpen((v) => !v)}
        className="grid size-11 place-items-center rounded-full"
      >
        <span className="grid size-9 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary-soft-ink">
          {initials(user)}
        </span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-full z-40 mt-2 w-72 rounded-card bg-surface p-2 shadow-raised ring-1 ring-border [animation:fade-in_150ms_ease-out]"
        >
          <div className="px-3 pt-2 pb-3">
            <p className="truncate font-semibold">{user?.name}</p>
            <p className="truncate text-sm text-ink-muted">{user?.email}</p>
          </div>
          <div className="h-px bg-border" />
          <div className="py-1">
            <button type="button" role="menuitem" className={item} onClick={toggle}>
              {theme === 'dark' ? <Sun className="size-5 text-ink-muted" aria-hidden="true" /> : <Moon className="size-5 text-ink-muted" aria-hidden="true" />}
              {theme === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'}
            </button>
            {showAdminLink && isStaff(user) && (
              <Link role="menuitem" to="/admin" className={item} onClick={() => setOpen(false)}>
                <LayoutDashboard className="size-5 text-ink-muted" aria-hidden="true" />
                <span className="flex-1">พื้นที่เจ้าหน้าที่</span>
                <span className="text-xs text-ink-subtle">สาธิต</span>
              </Link>
            )}
          </div>
          <div className="h-px bg-border" />
          <div className="pt-1">
            <button type="button" role="menuitem" className={`${item} text-danger hover:bg-danger-soft`} onClick={logout}>
              <LogOut className="size-5" aria-hidden="true" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
