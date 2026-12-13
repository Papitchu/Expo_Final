import { Compass } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import AdminLayout from './components/AdminLayout.jsx'
import AdminRoute from './components/AdminRoute.jsx'
import AppLayout from './components/AppLayout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import { EmptyState, LinkButton, Skeleton } from './components/ui.jsx'
import AuthProvider from './context/AuthContext.jsx'
import { AnalyticsPage, FloorMonitorPage, PatrolPage, PoliciesPage } from './pages/admin/StaffWorkspacePages.jsx'
import BookPage from './pages/BookPage.jsx'
import BookingDetailPage from './pages/BookingDetailPage.jsx'
import HomePage from './pages/HomePage.jsx'
import JoinGroupPage from './pages/JoinGroupPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import MyBookingsPage from './pages/MyBookingsPage.jsx'
import OnboardingPage from './pages/OnboardingPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import { t, useLanguage } from './i18n/index.js'

// Staff-only pages load on demand: the QR scanner alone is ~300 kB students never need.
const ManageSpacesPage = lazy(() => import('./pages/admin/ManageSpacesPage.jsx'))
const ScanCheckinPage = lazy(() => import('./pages/admin/ScanCheckinPage.jsx'))
const ManageStaffPage = lazy(() => import('./pages/admin/ManageStaffPage.jsx'))
const lazyPage = (Page) => (
  <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-[1400px]" />}>
    <Page />
  </Suspense>
)

function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <EmptyState icon={Compass} title={t("ไม่พบหน้านี้")} action={<LinkButton to="/">{t('กลับหน้าหลัก')}</LinkButton>}>
        {t('ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายไปแล้ว')}
      </EmptyState>
    </div>
  )
}

/** Old space detail / booking URLs now open the booking drawer on /book. */
function SpaceRedirect() {
  const { id } = useParams()
  return <Navigate to={`/book?space=${encodeURIComponent(id)}`} replace />
}

export default function App() {
  // Subscribing here re-renders the whole tree in place when the language changes (no remount,
  // so typed form values survive); components read the language through t().
  useLanguage()
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AdminRoute />}>
              <Route path="admin" element={<AdminLayout />}>
                <Route index element={<FloorMonitorPage />} />
                <Route path="scan" element={lazyPage(ScanCheckinPage)} />
                <Route path="patrol" element={<PatrolPage />} />
                <Route element={<AdminRoute adminOnly />}>
                  <Route path="spaces" element={lazyPage(ManageSpacesPage)} />
                  <Route path="staff" element={lazyPage(ManageStaffPage)} />
                  <Route path="policies" element={<PoliciesPage />} />
                </Route>
                <Route path="analytics" element={<AnalyticsPage />} />
              </Route>
            </Route>
            <Route element={<AppLayout />}>
              <Route index element={<HomePage />} />
              <Route path="book" element={<BookPage />} />
              <Route path="spaces/:id" element={<SpaceRedirect />} />
              <Route path="spaces/:id/book" element={<SpaceRedirect />} />
              <Route path="my-bookings" element={<MyBookingsPage />} />
              <Route path="bookings" element={<Navigate to="/my-bookings" replace />} />
              <Route path="bookings/:id" element={<BookingDetailPage />} />
              <Route path="join/:token" element={<JoinGroupPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
