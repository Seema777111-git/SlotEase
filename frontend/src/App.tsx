import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

const DesignSystem = lazy(() => import('./pages/DesignSystem'))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/design" element={<DesignSystem />} />
          <Route path="*" element={<Navigate to="/design" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
