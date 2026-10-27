import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './api/auth'

const DesignSystem = lazy(() => import('./pages/DesignSystem'))
// Owner-only code loads only when an owner needs it; customers on a booking page never fetch it.
const LoginPage = lazy(() => import('./features/auth/AuthPages').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => import('./features/auth/AuthPages').then((m) => ({ default: m.RegisterPage })))
const RequireOwner = lazy(() => import('./features/dashboard/DashboardLayout').then((m) => ({ default: m.RequireOwner })))
const LandingPage = lazy(() => import('./features/landing/LandingPage'))
const BookingPage = lazy(() => import('./features/booking/BookingPage'))
const TodayPage = lazy(() => import('./features/dashboard/TodayPage'))
const WeekPage = lazy(() => import('./features/dashboard/WeekPage'))
const StatsPage = lazy(() => import('./features/dashboard/StatsPage'))
const ServicesPage = lazy(() => import('./features/dashboard/ServicesPage'))
const HoursPage = lazy(() => import('./features/dashboard/HoursPage'))
const SettingsPage = lazy(() => import('./features/dashboard/SettingsPage'))

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/dashboard" element={<RequireOwner />}>
              <Route index element={<TodayPage />} />
              <Route path="week" element={<WeekPage />} />
              <Route path="stats" element={<StatsPage />} />
              <Route path="services" element={<ServicesPage />} />
              <Route path="hours" element={<HoursPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="/design" element={<DesignSystem />} />
            <Route path="/:slug" element={<BookingPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}
