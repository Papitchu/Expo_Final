import { ShieldAlert } from 'lucide-react'
import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import { devEvent } from '../utils/devMonitor.js'
import { isAdmin, isStaff } from '../utils/roles.js'
import { EmptyState, LinkButton } from './ui.jsx'
import { t } from '../i18n/index.js'

/**
 * Gate for /admin. Staff and admins get in; `adminOnly` routes (managing spaces and photos)
 * need the admin role. The server checks the role on every request as well.
 */
export default function AdminRoute({ adminOnly = false }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const allowed = adminOnly ? isAdmin(user) : isStaff(user)
  useEffect(() => {
    devEvent('auth', `Role check ${allowed ? 'passed' : 'denied'} · ${adminOnly ? 'admin' : 'staff'} page as ${user?.role}`, { path: pathname })
  }, [allowed, adminOnly, user?.role, pathname])
  if (allowed) return <Outlet />
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <EmptyState
        icon={ShieldAlert}
        title={adminOnly ? t('เฉพาะผู้ดูแลระบบ') : t('เฉพาะเจ้าหน้าที่')}
        action={<LinkButton to={adminOnly ? '/admin' : '/'}>{adminOnly ? t('กลับพื้นที่เจ้าหน้าที่') : t('กลับหน้าหลัก')}</LinkButton>}
      >
        {t('บัญชีนี้ไม่มีสิทธิ์เข้าหน้านี้ ติดต่อผู้ดูแลระบบเพื่อขอสิทธิ์')}
      </EmptyState>
    </div>
  )
}
