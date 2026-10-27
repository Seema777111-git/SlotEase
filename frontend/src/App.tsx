import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './api/auth'
import { LoginPage, RegisterPage } from './features/auth/AuthPages'
import { RequireOwner } from './features/dashboard/DashboardLayout'

const DesignSystem = lazy(() => import('./pages/DesignSystem'))
const BookingPage = lazy(() => import('./features/booking/BookingPage'))
const TodayPage = lazy(() => import('./features/dashboard/TodayPage'))

function Soon({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-[1152px]">
      <h1 className="text-[24px] leading-8 font-bold">{title}</h1>
      <p className="mt-1 text-[16px] text-muted">This screen is being built next.</p>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/dashboard" element={<RequireOwner />}>
              <Route index element={<TodayPage />} />
              <Route path="week" element={<Soon title="Week" />} />
              <Route path="stats" element={<Soon title="Stats" />} />
              <Route path="services" element={<Soon title="Services" />} />
              <Route path="hours" element={<Soon title="Working hours" />} />
              <Route path="settings" element={<Soon title="Settings" />} />
            </Route>
            <Route path="/design" element={<DesignSystem />} />
            <Route path="/:slug" element={<BookingPage />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}
