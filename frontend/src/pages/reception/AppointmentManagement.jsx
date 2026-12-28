import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  CalendarDays,
  CalendarPlus,
  MapPin,
  Clock3,
  RefreshCw,
  Search,
  Ticket,
} from 'lucide-react'

import api from '../../services/api'
import PortalLayout from '../../components/shared/PortalLayout'

import {
  Loading,
  Notice,
  EmptyState,
  StatusBadge,
  Modal,
} from '../../components/shared/UI'

import {
  formatDate,
  formatTime,
  formatSerial,
  getErrorMessage,
} from '../../utils/format'

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500'

function AppointmentContent() {
  const [appointments, setAppointments] = useState([])
  const [sessions, setSessions] = useState([])
  const [branches, setBranches] = useState([])

  const [branchId, setBranchId] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [status, setStatus] = useState('ALL')
  const [query, setQuery] = useState('')

  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [cancelError, setCancelError] = useState('')

  const cancelLock = useRef(false)

  useEffect(() => {
    let active = true

    Promise.all([
      api.get('/appointments'),
      api.get('/sessions'),
      api.get('/branches'),
    ])
      .then(([appointmentRes, sessionRes, branchRes]) => {
        if (!active) return

        setAppointments(appointmentRes.data.appointments)
        setSessions(sessionRes.data.sessions)
        setBranches(branchRes.data.branches)
        setError('')
      })
      .catch(err => {
        if (active) setError(getErrorMessage(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [refreshKey])

  function refresh() {
    setLoading(true)
    setRefreshKey(value => value + 1)
  }

  const branchAppointments = appointments.filter(
    appointment =>
      !branchId ||
      appointment.session.branch.id === branchId
  )

  const branchSessions = sessions.filter(
    session => !branchId || session.branchId === branchId
  )

  const visible = branchAppointments.filter(appointment => {
    const search = query.trim().toLowerCase()

    return (
      (!sessionId || appointment.sessionId === sessionId) &&
      (status === 'ALL' || appointment.status === status) &&
      (
        !search ||
        appointment.patient.name.toLowerCase().includes(search) ||
        formatSerial(appointment.serial).includes(search)
      )
    )
  })

  async function confirmCancellation() {
    if (!selected || cancelLock.current) return

    cancelLock.current = true
    setBusy(true)
    setCancelError('')

    try {
      const response = await api.patch(
        `/appointments/${selected.id}/cancel`
      )

      const updated = response.data.appointment

      setAppointments(current =>
        current.map(item =>
          item.id === updated.id ? updated : item
        )
      )

      setSuccess(
        `Appointment #${formatSerial(updated.serial)} cancelled successfully.`
      )

      setSelected(null)
      refresh()
    } catch (err) {
      setCancelError(getErrorMessage(err))
    } finally {
      cancelLock.current = false
      setBusy(false)
    }
  }

  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-5 rounded-3xl bg-slate-950 p-7 text-white sm:p-9">

        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
            Reception workspace
          </p>

          <h2 className="mt-2 text-3xl font-bold">
            Appointment management
          </h2>

          <p className="mt-3 max-w-lg text-sm text-slate-300">
            Monitor and manage patient bookings
            across your assigned healthcare branches.
          </p>
        </div>

        <Link
          to="/reception/patients"
          className="flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold hover:bg-teal-500"
        >
          <CalendarPlus className="h-5 w-5" />
          New booking
        </Link>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

        {[
          ['Total records', branchAppointments.length],
          [
            'Booked',
            branchAppointments.filter(
              a => a.status === 'BOOKED'
            ).length,
          ],
          [
            'Completed',
            branchAppointments.filter(
              a => a.status === 'COMPLETED'
            ).length,
          ],
          [
            'Cancelled',
            branchAppointments.filter(
              a => a.status === 'CANCELLED'
            ).length,
          ],
        ].map(([label, count]) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <p className="text-xs font-medium text-slate-500 sm:text-sm">
              {label}
            </p>

            <p className="mt-2 text-3xl font-bold text-slate-900">
              {loading ? '—' : count}
            </p>
          </div>
        ))}
      </div>

      <Notice message={error} />
      <Notice message={success} success />

      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 xl:grid-cols-4">

        <label className="space-y-2">
          <span className="text-xs font-semibold text-slate-600">
            Branch
          </span>

          <select
            value={branchId}
            onChange={event => {
              setBranchId(event.target.value)
              setSessionId('')
            }}
            className={inputClass}
          >
            <option value="">All assigned branches</option>

            {branches.map(branch => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold text-slate-600">
            Consultation session
          </span>

          <select
            value={sessionId}
            onChange={event => setSessionId(event.target.value)}
            className={inputClass}
          >
            <option value="">All sessions</option>

            {branchSessions.map(session => (
              <option key={session.id} value={session.id}>
                {session.doctor.user.name}
                {' — '}
                {formatDate(session.startsAt)}
                {' '}
                {formatTime(session.startsAt)}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold text-slate-600">
            Appointment status
          </span>

          <select
            value={status}
            onChange={event => setStatus(event.target.value)}
            className={inputClass}
          >
            {[
              'ALL',
              'BOOKED',
              'CHECKED_IN',
              'IN_CONSULTATION',
              'COMPLETED',
              'CANCELLED',
              'NO_SHOW',
            ].map(value => (
              <option key={value} value={value}>
                {value === 'ALL'
                  ? 'All statuses'
                  : value.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold text-slate-600">
            Search patient or serial
          </span>

          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />

            <input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search..."
              className={`${inputClass} pl-9`}
            />
          </div>
        </label>
      </section>

      <div className="flex items-center justify-between gap-3">

        <div>
          <h2 className="text-xl font-bold">
            Appointment records
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {visible.length} matching records
          </p>
        </div>

        <button
          onClick={refresh}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading ? (
        <Loading text="Loading appointments..." />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Try changing the filters or create a new patient booking."
        />
      ) : (
        <section className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

          {visible.map(appointment => {
            const session = appointment.session

            const canCancel =
              appointment.status === 'BOOKED' &&
              session.status === 'OPEN' &&
              new Date(session.endsAt) > new Date()

            return (
              <article
                key={appointment.id}
                className="grid gap-4 p-5 transition hover:bg-slate-50 xl:grid-cols-[85px_1fr_1fr_auto]"
              >
                <div className="flex items-center gap-3 xl:flex-col xl:justify-center xl:rounded-xl xl:bg-teal-50 xl:p-3">

                  <Ticket className="h-5 w-5 text-teal-600" />

                  <p className="text-2xl font-black text-teal-700">
                    {formatSerial(appointment.serial)}
                  </p>
                </div>

                <div className="space-y-2">
                  <h3 className="font-bold text-slate-900">
                    {appointment.patient.name}
                  </h3>

                  <p className="text-sm text-slate-600">
                    {session.doctor.user.name}
                  </p>

                  <p className="text-xs text-slate-500">
                    {session.doctor.specialization}
                  </p>
                </div>

                <div className="space-y-2 text-sm text-slate-600">

                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-teal-600" />
                    {session.branch.name}
                  </p>

                  <p className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 shrink-0 text-teal-600" />
                    {formatDate(session.startsAt)}
                  </p>

                  <p className="flex items-center gap-2">
                    <Clock3 className="h-4 w-4 shrink-0 text-teal-600" />
                    {formatTime(session.startsAt)}
                    {' – '}
                    {formatTime(session.endsAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 xl:flex-col xl:items-end xl:justify-center">

                  <StatusBadge status={appointment.status} />

                  {canCancel && (
                    <button
                      onClick={() => {
                        setCancelError('')
                        setSelected(appointment)
                      }}
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      Cancel booking
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </section>
      )}

      {selected && (
        <Modal
          title="Cancel patient appointment?"
          busy={busy}
          onClose={() => setSelected(null)}
        >
          <div className="space-y-2 rounded-xl bg-slate-50 p-4">

            <p className="font-bold">
              {selected.patient.name}
            </p>

            <p className="text-sm text-slate-600">
              Serial #{formatSerial(selected.serial)}
            </p>

            <p className="text-sm text-slate-600">
              {selected.session.doctor.user.name}
            </p>
          </div>

          <p className="my-4 text-sm leading-relaxed text-slate-600">
            Cancelling this appointment will release its capacity.
            The original record and serial number will be preserved.
            The patient cannot book this same session again.
          </p>

          <Notice message={cancelError} />

          <div className="mt-5 grid grid-cols-2 gap-3">

            <button
              disabled={busy}
              onClick={() => setSelected(null)}
              className="rounded-xl border border-slate-200 py-3 text-sm font-semibold"
            >
              Keep booking
            </button>

            <button
              disabled={busy}
              onClick={confirmCancellation}
              className="rounded-xl bg-red-600 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {busy ? 'Cancelling...' : 'Confirm cancellation'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

export default function AppointmentManagement() {
  return (
    <PortalLayout
      title="Appointments"
      subtitle="Branch-specific appointment management"
      roles={['RECEPTIONIST']}
    >
      <AppointmentContent />
    </PortalLayout>
  )
}
