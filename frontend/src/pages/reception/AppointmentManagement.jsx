import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  CalendarDays,
  CalendarPlus,
  MapPin,
  Clock3,
  RefreshCw,
  Search,
  Ticket,
  UserCheck,
  UserX,
} from 'lucide-react'

import api from '../../services/api'
import PortalLayout from '../../components/shared/PortalLayout'
import RealtimeStatus from '../../components/shared/RealtimeStatus'
import useQueueRealtime from '../../hooks/useQueueRealtime'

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

  // MEDIFLOW_RECEPTION_QUEUE

  const [queueAction, setQueueAction] = useState(null)
  const [queueActionError, setQueueActionError] = useState('')

  const cancelLock = useRef(false)

  const [currentTime, setCurrentTime] = useState(
    () => Date.now()
  )

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now())
    }, 15000)

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true

    Promise.all([
      api.get('/appointments', {
        params: sessionId ? { sessionId } : {},
      }),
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
        if (active) {
          setAppointments([])
          setError(getErrorMessage(err))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [refreshKey, sessionId])

  const refresh = useCallback(() => {
    setError('')
    setLoading(true)
    setRefreshKey(value => value + 1)
  }, [])

  // MEDIFLOW_RECEPTION_REALTIME

  const refreshFromRealtime = useCallback(() => {
    if (!cancelLock.current) {
      refresh()
    }
  }, [refresh])

  const realtimeStatus = useQueueRealtime(
    sessionId,
    refreshFromRealtime
  )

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

  visible.sort((a, b) => {
    if (a.sessionId === b.sessionId) {
      return a.serial - b.serial
    }

    return (
      new Date(a.session.startsAt) -
      new Date(b.session.startsAt)
    ) || a.sessionId.localeCompare(b.sessionId)
  })

  async function confirmQueueAction() {
    if (!queueAction || cancelLock.current) return

    cancelLock.current = true
    setBusy(true)
    setQueueActionError('')
    setSuccess('')

    const { type, appointment } = queueAction

    try {
      const endpoint = type === 'check-in'
        ? 'check-in'
        : 'no-show'

      await api.patch(
        `/queue/appointments/${appointment.id}/${endpoint}`
      )

      const serial = formatSerial(appointment.serial)

      setSuccess(
        type === 'check-in'
          ? `Patient #${serial} checked in successfully.`
          : `Patient #${serial} marked as no-show.`
      )

      setQueueAction(null)
      refresh()
    } catch (err) {
      setQueueActionError(getErrorMessage(err))
      refresh()
    } finally {
      cancelLock.current = false
      setBusy(false)
    }
  }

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
            Manage bookings, check in arriving patients
            and monitor consultation queues across your
            assigned healthcare branches.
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

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">

        {[
          ['Records shown', branchAppointments.length],
          [
            'Booked',
            branchAppointments.filter(
              a => a.status === 'BOOKED'
            ).length,
          ],
          [
            'Waiting',
            branchAppointments.filter(
              a => a.status === 'CHECKED_IN'
            ).length,
          ],
          [
            'In consultation',
            branchAppointments.filter(
              a => a.status === 'IN_CONSULTATION'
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

      <RealtimeStatus status={realtimeStatus} />

      <Notice message={error} />
      <Notice message={success} success />

      {!loading && appointments.length >= 200 && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          The appointment list may be limited by the API.
          Select a consultation session to narrow the results.
        </p>
      )}

      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 xl:grid-cols-4">

        <label className="space-y-2">
          <span className="text-xs font-semibold text-slate-600">
            Branch
          </span>

          <select
            value={branchId}
            onChange={event => {
              setBranchId(event.target.value)

              if (sessionId) {
                setSessionId('')
                setLoading(true)
              }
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
            onChange={event => {
              setSessionId(event.target.value)
              setLoading(true)
              setError('')
              setSuccess('')
            }}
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

            const sessionStarted =
              new Date(session.startsAt).getTime() <= currentTime

            const sessionNotEnded =
              new Date(session.endsAt).getTime() > currentTime

            const canCheckIn =
              appointment.status === 'BOOKED' &&
              session.status === 'OPEN' &&
              sessionNotEnded

            const canMarkNoShow =
              ['BOOKED', 'CHECKED_IN'].includes(
                appointment.status
              ) &&
              session.status !== 'CANCELLED' &&
              sessionStarted

            const canCancel =
              appointment.status === 'BOOKED' &&
              session.status === 'OPEN' &&
              new Date(session.endsAt).getTime() > currentTime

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

                  {appointment.checkedInAt && (
                    <p className="text-xs text-slate-500">
                      Checked in at {formatTime(appointment.checkedInAt)}
                    </p>
                  )}

                  {canCheckIn && (
                    <button
                      type="button"
                      disabled={busy || loading}
                      onClick={() => {
                        setQueueActionError('')
                        setQueueAction({
                          type: 'check-in',
                          appointment,
                        })
                      }}
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                    >
                      <UserCheck className="h-4 w-4" />
                      Check in
                    </button>
                  )}

                  {canMarkNoShow && (
                    <button
                      type="button"
                      disabled={busy || loading}
                      onClick={() => {
                        setQueueActionError('')
                        setQueueAction({
                          type: 'no-show',
                          appointment,
                        })
                      }}
                      className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <UserX className="h-4 w-4" />
                      Mark no-show
                    </button>
                  )}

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

      {queueAction && (
        <Modal
          title={
            queueAction.type === 'check-in'
              ? 'Confirm patient check-in'
              : 'Confirm patient no-show'
          }
          busy={busy}
          onClose={() => setQueueAction(null)}
        >
          <div className="space-y-2 rounded-xl bg-slate-50 p-4">
            <p className="break-words font-bold">
              {queueAction.appointment.patient.name}
            </p>

            <p className="text-sm text-slate-600">
              Serial #{formatSerial(
                queueAction.appointment.serial
              )}
            </p>

            <p className="text-sm text-slate-600">
              {queueAction.appointment.session.branch.name}
            </p>
          </div>

          <p className="my-4 text-sm leading-relaxed text-slate-600">
            {queueAction.type === 'check-in'
              ? 'Confirm that the patient has arrived. The patient will enter the waiting queue.'
              : 'Confirm that this patient is absent. The appointment will be marked as no-show.'}
          </p>

          <Notice message={queueActionError} />

          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => setQueueAction(null)}
              className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={busy || loading}
              onClick={confirmQueueAction}
              className={
                queueAction.type === 'check-in'
                  ? 'rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50'
                  : 'rounded-xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50'
              }
            >
              {busy
                ? 'Processing...'
                : queueAction.type === 'check-in'
                  ? 'Confirm check-in'
                  : 'Confirm no-show'}
            </button>
          </div>
        </Modal>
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
