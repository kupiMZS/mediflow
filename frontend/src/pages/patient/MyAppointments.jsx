import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  CalendarPlus,
  CalendarDays,
  Clock3,
  MapPin,
  Stethoscope,
  Ticket,
  Activity,
} from 'lucide-react'

import api from '../../services/api'
import PortalLayout from '../../components/shared/PortalLayout'
import PatientQueueTracker from './PatientQueueTracker'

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

function AppointmentsContent() {
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [filter, setFilter] = useState('ALL')

  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [cancelError, setCancelError] = useState('')

  // MEDIFLOW_PATIENT_QUEUE

  const [trackedId, setTrackedId] = useState(null)

  const [currentTime, setCurrentTime] = useState(
    () => Date.now()
  )

  const cancelLock = useRef(false)

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now())
    }, 15000)

    return () => clearInterval(timer)
  }, [])

  const updateQueueSnapshot = useCallback(queue => {
    setAppointments(current =>
      current.map(item =>
        item.id === queue.appointmentId
          ? {
              ...item,
              status: queue.status,
              checkedInAt: queue.checkedInAt,
              calledAt: queue.calledAt,
              completedAt: queue.completedAt,
              session: {
                ...item.session,
                status: queue.session.status,
              },
            }
          : item
      )
    )
  }, [])

  useEffect(() => {
    let active = true

    api.get('/appointments')
      .then(response => {
        if (active) {
          setAppointments(response.data.appointments)
        }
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
  }, [])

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

      setSuccess('Your appointment has been cancelled.')
      setSelected(null)
    } catch (err) {
      setCancelError(getErrorMessage(err))
    } finally {
      cancelLock.current = false
      setBusy(false)
    }
  }

  const activeCount = appointments.filter(a =>
    ['BOOKED', 'CHECKED_IN', 'IN_CONSULTATION'].includes(a.status) &&
    new Date(a.session.endsAt).getTime() > currentTime
  ).length

  const completedCount = appointments.filter(
    a => a.status === 'COMPLETED'
  ).length

  const cancelledCount = appointments.filter(
    a => a.status === 'CANCELLED'
  ).length

  const visible = appointments.filter(
    a => filter === 'ALL' || a.status === filter
  )

  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-slate-950 p-7 text-white sm:p-9">

        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
            Your healthcare journey
          </p>

          <h2 className="mt-2 text-3xl font-bold">
            My appointments
          </h2>

          <p className="mt-2 text-sm text-slate-300">
            Manage your bookings, consultation tickets and queue position.
          </p>
        </div>

        <Link
          to="/patient/book"
          className="flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold hover:bg-teal-500"
        >
          <CalendarPlus className="h-5 w-5" />
          New appointment
        </Link>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">

        {[
          ['Active', activeCount, 'text-teal-600'],
          ['Completed', completedCount, 'text-blue-600'],
          ['Cancelled', cancelledCount, 'text-slate-500'],
        ].map(([label, count, color]) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
          >
            <p className="text-xs font-medium text-slate-500 sm:text-sm">
              {label}
            </p>

            <p className={`mt-2 text-3xl font-bold ${color}`}>
              {count}
            </p>
          </div>
        ))}
      </div>

      <Notice message={error} />
      <Notice message={success} success />

      <div className="flex flex-wrap gap-2">
        {[
          'ALL',
          'BOOKED',
          'CHECKED_IN',
          'IN_CONSULTATION',
          'COMPLETED',
          'CANCELLED',
          'NO_SHOW',
        ].map(status => (
          <button
            key={status}
            onClick={() => {
                setFilter(status)
                setTrackedId(null)
              }}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              filter === status
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {status === 'ALL'
              ? 'All appointments'
              : status.replaceAll('_', ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <Loading text="Loading your appointments..." />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Your matching appointments will appear here."
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">

          {visible.map(appointment => {
            const session = appointment.session

            const canCancel =
              appointment.status === 'BOOKED' &&
              session.status === 'OPEN' &&
              new Date(session.endsAt).getTime() > currentTime

            return (
              <article
                key={appointment.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">

                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Ticket className="h-5 w-5 text-teal-600" />
                    Appointment ticket
                  </div>

                  <StatusBadge status={appointment.status} />
                </div>

                <div className="grid gap-5 p-5 sm:grid-cols-[110px_1fr]">

                  <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50 p-4">

                    <p className="text-xs font-semibold text-teal-700">
                      SERIAL
                    </p>

                    <p className="mt-2 text-4xl font-black text-teal-700">
                      {formatSerial(appointment.serial)}
                    </p>
                  </div>

                  <div className="space-y-3 text-sm text-slate-600">

                    <div className="flex items-start gap-2">
                      <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />

                      <div>
                        <p className="font-bold text-slate-900">
                          {session.doctor.user.name}
                        </p>

                        <p>{session.doctor.specialization}</p>
                      </div>
                    </div>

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
                      {formatTime(session.startsAt)} – {formatTime(session.endsAt)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">

                  <p className="text-xs text-slate-400">
                    Ref: {appointment.id.slice(0, 8).toUpperCase()}
                  </p>

                  <button
                    type="button"
                    disabled={busy}
                    aria-expanded={trackedId === appointment.id}
                    onClick={() => setTrackedId(current =>
                      current === appointment.id
                        ? null
                        : appointment.id
                    )}
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    <Activity className="h-4 w-4" />

                    {trackedId === appointment.id
                      ? 'Hide queue'
                      : 'Track queue'}
                  </button>

                  {canCancel && (
                    <button
                      onClick={() => {
                        setCancelError('')
                        setTrackedId(null)
                        setSelected(appointment)
                      }}
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      Cancel appointment
                    </button>
                  )}
                </div>

                {trackedId === appointment.id && (
                  <PatientQueueTracker
                    key={appointment.id}
                    appointmentId={appointment.id}
                    sessionId={appointment.sessionId}
                    onSnapshot={updateQueueSnapshot}
                  />
                )}
              </article>
            )
          })}
        </div>
      )}

      {selected && (
        <Modal
          title="Cancel appointment?"
          busy={busy}
          onClose={() => setSelected(null)}
        >
          <p className="text-sm leading-relaxed text-slate-600">
            Cancelling will release your appointment slot.
            You will not be able to book the same session again.
          </p>

          <div className="my-4 rounded-xl bg-slate-50 p-4">
            <p className="font-semibold">
              {selected.session.doctor.user.name}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Serial #{formatSerial(selected.serial)}
            </p>
          </div>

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

export default function MyAppointments() {
  return (
    <PortalLayout
      title="My appointments"
      subtitle="Manage your consultation bookings"
      roles={['PATIENT']}
    >
      <AppointmentsContent />
    </PortalLayout>
  )
}
