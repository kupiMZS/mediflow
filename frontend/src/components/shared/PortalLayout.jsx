import { useState } from 'react'

import {
  Navigate,
  NavLink,
  useNavigate,
} from 'react-router-dom'

import {
  HeartPulse,
  Activity,
  UsersRound,
  LayoutDashboard,
  CalendarPlus,
  CalendarDays,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Bell,
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext'
import NotificationBell from './NotificationBell'

const navigation = {
  DOCTOR: [
    {
      label: 'Overview',
      path: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      label: 'Patient queue',
      path: '/doctor/queue',
      icon: Activity,
    },
  ],
  ADMIN: [
    {
      label: 'Overview',
      path: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      label: 'Manage sessions',
      path: '/admin/sessions',
      icon: CalendarDays,
    },
    {
      label: 'Audit logs',
      path: '/admin/audit-logs',
      icon: ShieldCheck,
    },
  ],
  RECEPTIONIST: [
    {
      label: 'Overview',
      path: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      label: 'Patient management',
      path: '/reception/patients',
      icon: UsersRound,
    },
    {
      label: 'Appointments',
      path: '/reception/appointments',
      icon: CalendarDays,
    },
  ],
  PATIENT: [
    {
      label: 'Overview',
      path: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      label: 'Book appointment',
      path: '/patient/book',
      icon: CalendarPlus,
    },
    {
      label: 'My appointments',
      path: '/patient/appointments',
      icon: CalendarDays,
    },
    {
      label: 'Notifications',
      path: '/patient/notifications',
      icon: Bell,
    },
  ],
}

export default function PortalLayout({
  title,
  subtitle,
  roles,
  children,
}) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />
  }

  const links = navigation[user.role] || [
    {
      label: 'Overview',
      path: '/dashboard',
      icon: LayoutDashboard,
    },
  ]

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">

      {menuOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-950 text-white transition-transform duration-200 lg:translate-x-0 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-6 py-7">
          <NavLink
            to="/dashboard"
            className="flex items-center gap-3"
          >
            <div className="rounded-xl bg-teal-500/15 p-2.5">
              <HeartPulse className="h-6 w-6 text-teal-400" />
            </div>

            <div>
              <p className="text-xl font-bold tracking-tight">
                MediFlow
              </p>
              <p className="text-[10px] text-slate-400">
                Healthcare without the wait
              </p>
            </div>
          </NavLink>

          <button
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-4">
          <p className="mb-4 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            {user.role} PORTAL
          </p>

          <nav className="space-y-1">
            {links.map(({ label, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    isActive
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-4">
          <div className="mb-4 rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-xs text-teal-300">
              <ShieldCheck className="h-4 w-4" />
              Secure portal
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              MediFlow demonstration system.
              All records are fictional.
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-300 hover:bg-white/10"
          >
            <LogOut className="h-5 w-5" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex min-h-20 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-4 backdrop-blur sm:px-8">

          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              aria-label="Open navigation"
              onClick={() => setMenuOpen(true)}
              className="rounded-lg p-2 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-6 w-6" />
            </button>

            <div className="min-w-0">
              <h1 className="break-words text-lg font-bold sm:text-xl">
                {title}
              </h1>

              {subtitle && (
                <p className="hidden text-xs text-slate-500 sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">

            {user.role === 'PATIENT' && (
              <NotificationBell />
            )}

            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">
                {user.name}
              </p>

              <p className="text-xs text-slate-500">
                {user.role.toLowerCase()}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-100 font-bold text-teal-700">
              {user.name.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
          {children}
        </main>

        <footer className="px-6 pb-6 text-center text-xs text-slate-400">
          MediFlow — Multi-branch healthcare management
        </footer>
      </div>
    </div>
  )
}
