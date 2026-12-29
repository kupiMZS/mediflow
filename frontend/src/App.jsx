import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import { AuthProvider } from './context/AuthContext'
import NotificationProvider from './context/NotificationProvider'

import Login from './pages/Login'
import Dashboard from './pages/Dashboard'

import BookAppointment from './pages/patient/BookAppointment'
import MyAppointments from './pages/patient/MyAppointments'
import Notifications from './pages/patient/Notifications'

import PatientManagement from './pages/reception/PatientManagement'
import AppointmentManagement from './pages/reception/AppointmentManagement'

import SessionManagement from './pages/admin/SessionManagement'
import AuditLogs from './pages/admin/AuditLogs'
import DoctorQueue from './pages/doctor/DoctorQueue'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <Routes>

          <Route
            path="/"
            element={<Navigate to="/login" replace />}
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
