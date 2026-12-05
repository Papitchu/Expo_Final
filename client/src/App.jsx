import { Compass } from 'lucide-react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import AdminLayout from './components/AdminLayout.jsx'
import AppLayout from './components/AppLayout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import { EmptyState, LinkButton } from './components/ui.jsx'
import AuthProvider from './context/AuthContext.jsx'
import { AnalyticsPage, FloorMonitorPage, PatrolPage, PoliciesPage } from './pages/AdminPages.jsx'
import BookPage from './pages/BookPage.jsx'
import BookingDetailPage from './pages/BookingDetailPage.jsx'
import HomePage from './pages/HomePage.jsx'
import JoinGroupPage from './pages/JoinGroupPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import MyBookingsPage from './pages/MyBookingsPage.jsx'
import OnboardingPage from './pages/OnboardingPage.jsx'

function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <EmptyState icon={Compass} title="ไม่พบหน้านี้" action={<LinkButton to="/">กลับหน้าหลัก</LinkButton>}>
        ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายไปแล้ว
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
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<FloorMonitorPage />} />
              <Route path="patrol" element={<PatrolPage />} />
              <Route path="policies" element={<PoliciesPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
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
