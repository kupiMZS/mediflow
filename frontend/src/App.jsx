import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import { AuthProvider } from './context/AuthContext'
import NotificationProvider from './context/NotificationProvider'

import Login from './pages/Login'
import { lazy, Suspense } from 'react'
import Dashboard from './pages/Dashboard'

import BookAppointment from './pages/patient/BookAppointment'
import MyAppointments from './pages/patient/MyAppointments'
import Notifications from './pages/patient/Notifications'

import PatientManagement from './pages/reception/PatientManagement'
import AppointmentManagement from './pages/reception/AppointmentManagement'

import SessionManagement from './pages/admin/SessionManagement'
import AuditLogs from './pages/admin/AuditLogs'
import DoctorQueue from './pages/doctor/DoctorQueue'

const Landing = lazy(() => import('./pages/Landing'))

function LandingFallback() {
  return (
    <div
      role="status"
      className="min-h-screen flex items-center justify-center bg-slate-950 text-teal-400"
    >
      <div className="text-center">
        <div className="mx-auto mb-4 h-10 w-10 rounded-full border-2 border-teal-400/20 border-t-teal-400 motion-safe:animate-spin" />
        <p className="text-lg font-semibold">MediFlow</p>
        <p className="mt-2 text-sm text-slate-400">
          Loading workspace...
        </p>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <Routes>

          <Route
            path="/"
            element={
              <Suspense fallback={<LandingFallback />}>
                <Landing />
              </Suspense>
            }
          />

          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/dashboard"
            element={<Dashboard />}
          />

          <Route
            path="/patient/book"
            element={<BookAppointment />}
          />

          <Route
            path="/patient/appointments"
            element={<MyAppointments />}
          />

          <Route
            path="/patient/notifications"
            element={<Notifications />}
          />

          <Route
            path="/reception/patients"
            element={<PatientManagement />}
          />

          <Route
            path="/reception/appointments"
            element={<AppointmentManagement />}
          />

          <Route
            path="/admin/sessions"
            element={<SessionManagement />}
          />

          <Route
            path="/admin/audit-logs"
            element={<AuditLogs />}
          />

          <Route
            path="/doctor/queue"
            element={<DoctorQueue />}
          />

          <Route
            path="*"
            element={<Navigate to="/login" replace />}
          />

          </Routes>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
