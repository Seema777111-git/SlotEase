import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

const DesignSystem = lazy(() => import('./pages/DesignSystem'))
const BookingPage = lazy(() => import('./features/booking/BookingPage'))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/design" element={<DesignSystem />} />
          <Route path="/:slug" element={<BookingPage />} />
          <Route path="*" element={<Navigate to="/glow-salon" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
