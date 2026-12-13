import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import { BrandMark } from './Brand.jsx'
import { t } from '../i18n/index.js'

/** Gate for signed-in routes; keeps the target path (e.g. a QR join link) in ?next=. */
export default function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="grid min-h-dvh place-items-center" role="status">
        <div className="flex flex-col items-center gap-3 text-sm text-ink-muted">
          <BrandMark className="size-10" />
          {t('กำลังตรวจสอบการเข้าสู่ระบบ…')}
        </div>
      </div>
    )
  }
  if (status === 'anonymous') {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return <Outlet />
}
