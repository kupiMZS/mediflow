import { Link as PortalLink } from 'react-router-dom'
import { Navigate } from 'react-router-dom'

import {
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  CalendarDays,
  Activity,
  Bell,
  ArrowUpRight,
} from 'lucide-react'

import Brand from '../components/Brand'
import NotificationBell from '../components/shared/NotificationBell'
import { useAuth } from '../context/AuthContext'

const descriptions = {
  PATIENT: 'Manage your appointments and track your consultation queue.',
  DOCTOR: 'Manage your sessions and patient consultations.',
  RECEPTIONIST: 'Coordinate patient registrations and appointments.',
  ADMIN: 'Manage healthcare operations and monitor system activity.',
}

const features = {
  PATIENT: [
    ['Appointments', 'Book and manage your appointments.', CalendarDays],
    ['Live Queue', 'Track your consultation progress.', Activity],
    ['Notifications', 'Receive important appointment updates.', Bell],
  ],
  DOCTOR: [
    ['My Sessions', 'View assigned consultation sessions.', CalendarDays],
    ['Patient Queue', 'Manage waiting patients.', Activity],
    ['Schedule Changes', 'Manage session availability.', Bell],
  ],
  RECEPTIONIST: [
    ['Patient Records', 'Search and register patients.', CalendarDays],
    ['Check-in Queue', 'Manage arriving patients.', Activity],
    ['Appointments', 'Coordinate appointment bookings.', Bell],
  ],
  ADMIN: [
    ['Doctor Sessions', 'Manage consultation schedules.', CalendarDays],
    ['Operations', 'Monitor healthcare workflows.', Activity],
    ['Audit Logs', 'Review important system activity.', ShieldCheck],
  ],
}

export default function Dashboard() {
  const { user, logout } = useAuth()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const date = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).format(new Date())

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">

      <aside className="flex shrink-0 flex-col bg-slate-950 p-6 text-white md:sticky md:top-0 md:h-screen md:w-72">

        <Brand light />

        <p className="mt-12 text-xs font-semibold tracking-widest text-slate-500">
          {user.role} WORKSPACE
        </p>

        <div className="mt-4 flex items-center gap-3 rounded-xl bg-teal-700 px-4 py-3">
          <LayoutDashboard size={19} />
          <span className="font-medium">Overview</span>
        </div>

        <div className="mt-8 rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-2 text-sm text-teal-300">
            <ShieldCheck size={18} />
            Authenticated
          </div>

          <p className="mt-2 break-all text-xs text-slate-400">
            {user.email}
          </p>
        </div>

        <button
          onClick={logout}
          className="mt-6 flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white md:mt-auto"
        >
          <LogOut size={19} />
          Sign out
        </button>

      </aside>

      <main className="min-w-0 flex-1">
      {/* MEDIFLOW_DOCTOR_ACTIONS */}
      {user.role === 'DOCTOR' && (
        <section className="p-4 sm:p-6">
          <PortalLink
            to="/doctor/queue"
            className="group block rounded-2xl bg-teal-600 p-6 text-white shadow-sm transition hover:bg-teal-700"
          >
            <div className="flex items-center justify-between gap-3">
              <Activity className="h-8 w-8 text-teal-100" />
              <ArrowUpRight className="h-5 w-5 transition group-hover:-translate-y-1 group-hover:translate-x-1" />
            </div>

            <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-teal-100">
              Consultation management
            </p>

            <h2 className="mt-2 text-xl font-bold">
              Open doctor queue
            </h2>

            <p className="mt-2 text-sm text-teal-50">
              Manage waiting patients, call the next serial
              and complete consultations.
            </p>
          </PortalLink>
        </section>
      )}

      {/* MEDIFLOW_ADMIN_ACTIONS */}
      {user.role === 'ADMIN' && (
        <section className="grid gap-4 p-4 sm:p-6">
          <PortalLink
            to="/admin/sessions"
            className="group rounded-2xl bg-teal-600 p-6 text-white shadow-sm transition hover:bg-teal-700"
          >
            <div className="flex items-start justify-between gap-3">
              <CalendarDays className="h-7 w-7 text-teal-100" />
              <ArrowUpRight className="h-5 w-5 transition group-hover:-translate-y-1 group-hover:translate-x-1" />
            </div>

            <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-teal-100">
              Administration
            </p>

            <h2 className="mt-2 text-xl font-bold">
              Manage sessions
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-teal-50">
              Create consultation schedules, coordinate doctors
              and monitor appointment capacity.
            </p>
          </PortalLink>
        </section>
      )}

      {/* MEDIFLOW_RECEPTION_ACTIONS */}
      {user.role === 'RECEPTIONIST' && (
        <section className="mb-6 grid gap-4 sm:grid-cols-2">

          <PortalLink
            to="/reception/patients"
            className="rounded-2xl bg-teal-600 p-5 text-white shadow-sm transition hover:bg-teal-700"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-100">
              Reception services
            </p>

            <h2 className="mt-2 text-xl font-bold">
              Patient management
            </h2>

            <p className="mt-2 text-sm text-teal-50">
              Find patients, register walk-ins and book consultations.
            </p>
          </PortalLink>

          <PortalLink
            to="/reception/appointments"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-400"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600">
              Appointment services
            </p>

            <h2 className="mt-2 text-xl font-bold text-slate-900">
              Manage appointments
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              View and manage bookings in your assigned branches.
            </p>
          </PortalLink>

        </section>
      )}

      {/* MEDIFLOW_PATIENT_ACTIONS */}
      {user.role === 'PATIENT' && (
        <section className="mb-6 grid gap-4 sm:grid-cols-2">
          <PortalLink
            to="/patient/book"
            className="rounded-2xl bg-teal-600 p-5 text-white shadow-sm transition hover:bg-teal-700"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-100">
              Online booking
            </p>
            <h2 className="mt-2 text-xl font-bold">
              Book an appointment
            </h2>
            <p className="mt-2 text-sm text-teal-50">
              Find a doctor and reserve your consultation.
            </p>
          </PortalLink>

          <PortalLink
            to="/patient/appointments"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-400"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600">
              Patient services
            </p>
            <h2 className="mt-2 text-xl font-bold text-slate-900">
              My appointments
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              View serial numbers and manage bookings.
            </p>
          </PortalLink>
        </section>
      )}


        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4 lg:px-10">

          <div>
            <p className="text-xs text-slate-500">{date}</p>

            <h1 className="mt-1 font-semibold text-slate-900">
              Overview
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">

            {user.role === 'PATIENT' && (
              <NotificationBell />
            )}

            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{user.name}</p>
              <p className="text-xs text-slate-500">{user.role}</p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-100 font-bold text-teal-800">
              {user.name.slice(0, 1)}
            </div>

          </div>

        </header>

        <section className="p-6 lg:p-10">

          <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-8 text-white lg:p-10">

            <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl" />

            <div className="relative">

              <span className="inline-flex rounded-full bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
                {user.role} PORTAL
              </span>

              <h2 className="mt-5 text-3xl font-bold tracking-tight lg:text-4xl">
                Welcome, {user.name}
              </h2>

              <p className="mt-3 max-w-xl text-slate-300">
                {descriptions[user.role]}
              </p>

            </div>

          </div>

          <div className="mb-5 mt-10">
            <h2 className="text-xl font-bold">
              Your workspace
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

            {features[user.role].map(([title, description, Icon]) => (
              <article
                key={title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >

                <div className="flex items-center justify-between">

                  <div className="rounded-xl bg-teal-50 p-3 text-teal-700">
                    <Icon size={25} />
                  </div>

                  <ArrowUpRight size={18} className="text-slate-300" />

                </div>

                <h3 className="mt-5 text-lg font-bold">
                  {title}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {description}
                </p>

                {user.role === 'ADMIN' &&
                  title === 'Audit Logs' && (
                    <PortalLink
                      to="/admin/audit-logs"
                      className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-700 transition hover:bg-teal-100"
                    >
                      Open audit logs
                      <ArrowUpRight size={16} />
                    </PortalLink>
                  )}

                {user.role === 'PATIENT' &&
                  title === 'Notifications' && (
                    <PortalLink
                      to="/patient/notifications"
                      className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-700 transition hover:bg-teal-100"
                    >
                      Open notifications
                      <ArrowUpRight size={16} />
                    </PortalLink>
                  )}

              </article>
            ))}

          </div>

          <div className="mt-8 flex items-start gap-4 rounded-2xl border border-teal-200 bg-teal-50 p-6">

            <ShieldCheck
              className="shrink-0 text-teal-700"
              size={28}
            />

            <div>
              <h3 className="font-semibold text-teal-900">
                Account authenticated
              </h3>

              <p className="mt-1 text-sm text-teal-800">
                You have successfully signed in to your MediFlow workspace.
              </p>
            </div>

          </div>

          <footer className="mt-10 text-center text-xs text-slate-400">
            MediFlow · Demonstration environment · Fictional data only
          </footer>

        </section>
      </main>
    </div>
  )
}
