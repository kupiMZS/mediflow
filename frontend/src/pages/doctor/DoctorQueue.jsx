import { useCallback, useEffect, useRef, useState } from 'react'

import {
  Activity,
  CalendarDays,
  UsersRound,
  Clock,
  CheckCircle2,
  RefreshCw,
  UserRound,
  ArrowRight,
} from 'lucide-react'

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

import api from '../../services/api'

import {
  formatDate,
  formatTime,
  formatSerial,
  getErrorMessage,
} from '../../utils/format'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50'

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className={`inline-flex rounded-xl p-2.5 ${color}`}>
        <Icon className="h-5 w-5" />
      </div>

      <p className="mt-3 text-xs font-medium text-slate-500">
        {label}
      </p>

      <p className="mt-1 text-3xl font-bold text-slate-900">
        {value}
      </p>
    </article>
  )
}

function isRunning(session, now) {
  return (
    session.status === 'OPEN' &&
    new Date(session.startsAt).getTime() <= now &&
    new Date(session.endsAt).getTime() > now
  )
}

function chooseSession(sessions) {
  const now = Date.now()

  return (
    sessions.find(session => isRunning(session, now)) ||
    sessions.find(session =>
      session.status === 'OPEN' &&
      new Date(session.startsAt).getTime() > now
    ) ||
    sessions[0]
  )?.id || ''
}

function PatientRow({ appointment, children }) {
  return (
    <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-lg font-bold text-teal-700">
          {formatSerial(appointment.serial)}
        </div>

        <div className="min-w-0">
          <p className="break-words font-semibold text-slate-900">
            {appointment.patient.name}
          </p>

          <div className="mt-1">
            <StatusBadge status={appointment.status} />
          </div>

          {appointment.checkedInAt && (
            <p className="mt-1 text-xs text-slate-500">
              Checked in: {formatTime(appointment.checkedInAt)}
            </p>
          )}
        </div>
      </div>

      {children}
    </article>
  )
}

function QueueWorkspace() {
  const [sessions, setSessions] = useState(null)
  const [sessionId, setSessionId] = useState('')
  const [queue, setQueue] = useState(null)

  const [sessionError, setSessionError] = useState('')
  const [queueError, setQueueError] = useState('')
  const [actionError, setActionError] = useState('')
  const [success, setSuccess] = useState('')

  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [confirmation, setConfirmation] = useState(null)
  const [now, setNow] = useState(() => Date.now())

  const mutationLock = useRef(false)

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now())
    }, 15000)

    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function loadSessions() {
      try {
        const { data } = await api.get('/sessions', {
          signal: controller.signal,
        })

        if (controller.signal.aborted) return

        const list = [...data.sessions].sort(
          (a, b) =>
            new Date(a.startsAt) - new Date(b.startsAt)
        )

        setSessions(list)

        setSessionId(current =>
          list.some(session => session.id === current)
            ? current
            : chooseSession(list)
        )
      } catch (error) {
        if (!controller.signal.aborted) {
          setSessionError(getErrorMessage(error))
        }
      }
    }

    loadSessions()

    return () => controller.abort()
  }, [revision])

  useEffect(() => {
    if (!sessionId) return

    const controller = new AbortController()

    async function loadQueue() {
      try {
        const { data } = await api.get('/appointments', {
          params: { sessionId },
          signal: controller.signal,
        })

        if (controller.signal.aborted) return

        const appointments = [...data.appointments].sort(
          (a, b) => a.serial - b.serial
        )

        setQueue({
          sessionId,
          appointments,
        })
      } catch (error) {
        if (!controller.signal.aborted) {
          setQueueError(getErrorMessage(error))
        }
      }
    }

    loadQueue()

    return () => controller.abort()
  }, [sessionId, revision])

  const refresh = useCallback(() => {
    setSessions(null)
    setQueue(null)
    setSessionError('')
    setQueueError('')
    setRevision(value => value + 1)
  }, [])

  // MEDIFLOW_DOCTOR_REALTIME

  const refreshFromRealtime = useCallback(() => {
    if (!mutationLock.current) {
      refresh()
    }
  }, [refresh])

  const realtimeStatus = useQueueRealtime(
    sessionId,
    refreshFromRealtime
  )

  function changeSession(event) {
    setSessionId(event.target.value)
    setQueue(null)
    setQueueError('')
    setActionError('')
    setSuccess('')
  }

  const session = sessions?.find(
    item => item.id === sessionId
  )

  const queueReady =
    queue !== null &&
    queue.sessionId === sessionId

  const appointments = queueReady
    ? queue.appointments
    : []

  const waiting = appointments.filter(
    item => item.status === 'CHECKED_IN'
  )

  const booked = appointments.filter(
    item => item.status === 'BOOKED'
  )

  const active = appointments.find(
    item => item.status === 'IN_CONSULTATION'
  )

  const completed = appointments.filter(
    item => item.status === 'COMPLETED'
  )

  const history = appointments.filter(item =>
    ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(
      item.status
    )
  )

  const running = session
    ? isRunning(session, now)
    : false

  const canCallNext =
    queueReady &&
    running &&
    waiting.length > 0 &&
    !active &&
    !busy

  const canMarkNoShow =
    session &&
    session.status !== 'CANCELLED' &&
    new Date(session.startsAt).getTime() <= now &&
    queueReady &&
    !busy

  async function executeAction() {
    if (!confirmation || mutationLock.current) return

    mutationLock.current = true
    setBusy(true)
    setActionError('')
    setSuccess('')

    try {
      if (confirmation.type === 'call') {
        await api.post(
          `/queue/sessions/${sessionId}/call-next`
        )

        setSuccess('Next patient called successfully.')
      }

      if (confirmation.type === 'complete') {
        await api.patch(
          `/queue/appointments/${confirmation.appointment.id}/complete`
        )

        setSuccess('Consultation completed successfully.')
      }

      if (confirmation.type === 'no-show') {
        await api.patch(
          `/queue/appointments/${confirmation.appointment.id}/no-show`
        )

        setSuccess('Patient marked as no-show.')
      }
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setConfirmation(null)
      refresh()
      setBusy(false)
      mutationLock.current = false
    }
  }

  return (
    <>
      <section className="rounded-2xl bg-slate-900 p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-medium text-teal-300">
              <Activity className="h-5 w-5" />
              Consultation workspace
            </div>

            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
              Manage your patient queue
            </h2>

            <p className="mt-2 max-w-lg text-sm text-slate-300">
              View assigned sessions, call waiting patients
              and manage consultation progress.
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={busy || !!confirmation}
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold transition hover:bg-white/20 disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh queue
          </button>
        </div>
      </section>

      <RealtimeStatus status={realtimeStatus} />

      <Notice message={sessionError} />
      <Notice message={queueError} />
      <Notice message={actionError} />
      <Notice message={success} success />

      {sessions === null && !sessionError && (
        <Loading text="Loading consultation sessions..." />
      )}

      {sessions?.length === 0 && (
        <EmptyState
          title="No consultation sessions"
          description="Your assigned consultation sessions will appear here."
        />
      )}

      {sessions?.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <label
            htmlFor="doctor-session"
            className="mb-2 block text-sm font-semibold"
          >
            Consultation session
          </label>

          <select
            id="doctor-session"
            value={sessionId}
            onChange={changeSession}
            disabled={busy || !!confirmation}
            className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-teal-600"
          >
            <option value="" disabled>
              Select a session
            </option>

            {sessions.map(item => (
              <option key={item.id} value={item.id}>
                {item.branch.name} — {formatDate(item.startsAt)}
                {' — '}{formatTime(item.startsAt)}
                {' — '}{item.status}
              </option>
            ))}
          </select>

          {session && (
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <CalendarDays className="h-5 w-5 text-teal-600" />

              <span className="break-words">
                {formatTime(session.startsAt)} – {formatTime(session.endsAt)}
              </span>

              <StatusBadge status={session.status} />

              <span>
                Capacity: {session.capacity}
              </span>

              <span className={running
                ? 'font-semibold text-teal-700'
                : 'text-slate-500'
              }>
                {running
                  ? 'Session in progress'
                  : 'Outside active session hours'}
              </span>
            </div>
          )}
        </section>
      )}

      {session && !queueReady && !queueError && (
        <Loading text="Loading patient queue..." />
      )}

      {session && queueReady && (
        <>
          <section
            aria-label="Queue statistics"
            className="grid grid-cols-2 gap-3 xl:grid-cols-4"
          >
            <StatCard
              label="Appointments shown"
              value={appointments.length}
              icon={CalendarDays}
              color="bg-blue-50 text-blue-700"
            />

            <StatCard
              label="Waiting"
              value={waiting.length}
              icon={Clock}
              color="bg-amber-50 text-amber-700"
            />

            <StatCard
              label="In consultation"
              value={active ? 1 : 0}
              icon={Activity}
              color="bg-violet-50 text-violet-700"
            />

            <StatCard
              label="Completed"
              value={completed.length}
              icon={CheckCircle2}
              color="bg-teal-50 text-teal-700"
            />
          </section>

          {appointments.length >= 200 && (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              The appointment list may be limited by the API.
              These statistics describe only the returned records.
            </p>
          )}

          <div className="grid min-w-0 gap-6 xl:grid-cols-2">
            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex items-center gap-2">
                <UserRound className="h-5 w-5 text-teal-600" />

                <h2 className="text-lg font-bold">
                  Current consultation
                </h2>
              </div>

              {active ? (
                <div className="mt-5">
                  <div className="rounded-2xl bg-violet-50 p-5">
                    <p className="text-sm font-medium text-violet-700">
                      Current serial
                    </p>

                    <p className="mt-1 text-5xl font-bold text-violet-800">
                      {formatSerial(active.serial)}
                    </p>

                    <p className="mt-3 break-words text-xl font-semibold text-slate-900">
                      {active.patient.name}
                    </p>

                    {active.calledAt && (
                      <p className="mt-2 text-sm text-slate-600">
                        Called at {formatTime(active.calledAt)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    className={`${primaryButton} mt-4 w-full`}
                    onClick={() => setConfirmation({
                      type: 'complete',
                      appointment: active,
                    })}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    Complete consultation
                  </button>
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-slate-200 p-6 text-center">
                  <Activity className="mx-auto h-10 w-10 text-slate-300" />

                  <p className="mt-3 font-semibold">
                    No active consultation
                  </p>

                  <p className="mt-2 text-sm text-slate-500">
                    Call the next checked-in patient when ready.
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={!canCallNext}
                className={`${primaryButton} mt-4 w-full`}
                onClick={() => setConfirmation({
                  type: 'call',
                })}
              >
                Call next patient
                <ArrowRight className="h-5 w-5" />
              </button>

              {!running && (
                <p className="mt-3 text-sm text-slate-500">
                  New consultations can only start during an
                  open, active session.
                </p>
              )}
            </section>

            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex items-center gap-2">
                <UsersRound className="h-5 w-5 text-teal-600" />

                <h2 className="text-lg font-bold">
                  Waiting patients
                </h2>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Checked-in patients in serial order.
              </p>

              <div className="mt-5 space-y-3">
                {waiting.length === 0 && (
                  <EmptyState
                    title="No waiting patients"
                    description="Checked-in patients will appear here."
                  />
                )}

                {waiting.map(item => (
                  <PatientRow
                    key={item.id}
                    appointment={item}
                  >
                    <button
                      type="button"
                      disabled={!canMarkNoShow}
                      aria-label={`Mark serial ${formatSerial(item.serial)} as no-show`}
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
                      onClick={() => setConfirmation({
                        type: 'no-show',
                        appointment: item,
                      })}
                    >
                      No-show
                    </button>
                  </PatientRow>
                ))}
              </div>
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-bold">
              Awaiting check-in ({booked.length})
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Booked patients must check in with reception before consultation.
            </p>

            <div className="mt-4 space-y-3">
              {booked.length === 0 && (
                <p className="text-sm text-slate-500">
                  No patients awaiting check-in.
                </p>
              )}

              {booked.map(item => (
                <PatientRow key={item.id} appointment={item} />
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-bold">
              Appointment history ({history.length})
            </h2>

            <div className="mt-4 space-y-3">
              {history.length === 0 && (
                <p className="text-sm text-slate-500">
                  No completed, cancelled or no-show appointments.
                </p>
              )}

              {history.map(item => (
                <PatientRow key={item.id} appointment={item} />
              ))}
            </div>
          </section>
        </>
      )}

      {confirmation && (
        <Modal
          title={
            confirmation.type === 'call'
              ? 'Call next patient'
              : confirmation.type === 'complete'
                ? 'Complete consultation'
                : 'Mark patient as no-show'
          }
          busy={busy}
          onClose={() => setConfirmation(null)}
        >
          <p className="break-words text-sm leading-relaxed text-slate-600">
            {confirmation.type === 'call'
              ? 'Call the next eligible checked-in patient? The backend will select the earliest waiting serial.'
              : confirmation.type === 'complete'
                ? `Complete the consultation for ${confirmation.appointment.patient.name}?`
                : `Mark ${confirmation.appointment.patient.name} as no-show?`}
          </p>

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={busy}
              className={secondaryButton}
              onClick={() => setConfirmation(null)}
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={executeAction}
              className={
                confirmation.type === 'no-show'
                  ? 'rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50'
                  : primaryButton
              }
            >
              {busy ? 'Processing...' : 'Confirm'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

export default function DoctorQueue() {
  return (
    <PortalLayout
      title="Doctor queue"
      subtitle="Consultation management"
      roles={['DOCTOR']}
    >
      <QueueWorkspace />
    </PortalLayout>
  )
}
