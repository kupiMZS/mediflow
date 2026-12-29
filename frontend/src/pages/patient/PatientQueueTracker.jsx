import { useCallback, useEffect, useState } from 'react'

import {
  Activity,
  Clock3,
  RefreshCw,
  CheckCircle2,
  Ticket,
  UsersRound,
} from 'lucide-react'

import api from '../../services/api'
import RealtimeStatus from '../../components/shared/RealtimeStatus'
import useQueueRealtime from '../../hooks/useQueueRealtime'

import {
  Loading,
  Notice,
  StatusBadge,
} from '../../components/shared/UI'

import {
  formatDate,
  formatTime,
  formatSerial,
  getErrorMessage,
} from '../../utils/format'

function getStatusMessage(queue) {
  switch (queue.status) {
    case 'COMPLETED':
      return 'Your consultation has been completed.'

    case 'CANCELLED':
      return 'This appointment has been cancelled.'

    case 'NO_SHOW':
      return 'This appointment has been marked as no-show.'

    case 'IN_CONSULTATION':
      return 'Your consultation is in progress.'

    default:
      break
  }

  if (!queue.queueAvailable) {
    return 'The queue is currently unavailable. Please contact reception for assistance.'
  }

  if (queue.status === 'BOOKED') {
    return 'Please check in with reception when you arrive. Your queue position will become available after check-in.'
  }

  if (
    queue.status === 'CHECKED_IN' &&
    !queue.sessionStarted
  ) {
    return 'You are checked in. Your scheduled consultation session has not started yet.'
  }

  if (queue.status === 'CHECKED_IN') {
    return queue.patientsAhead === 0
      ? 'You are next in the waiting queue. Please remain available.'
      : 'You are checked in. Please wait for your serial to be called.'
  }

  return 'Refresh the queue to view your latest appointment status.'
}

function QueueMetric({
  label,
  value,
  icon: Icon,
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <Icon className="h-5 w-5 text-teal-600" />

      <p className="mt-3 text-xs font-medium text-slate-500">
        {label}
      </p>

      <p className="mt-1 break-words text-xl font-bold text-slate-900 sm:text-2xl">
        {value}
      </p>
    </div>
  )
}

function QueueProgress({ status }) {
  const stages = [
    ['BOOKED', 'Booked'],
    ['CHECKED_IN', 'Checked in'],
    ['IN_CONSULTATION', 'Consultation'],
    ['COMPLETED', 'Completed'],
  ]

  const currentIndex = stages.findIndex(
    ([value]) => value === status
  )

  if (currentIndex === -1) return null

  return (
    <ol
      aria-label="Consultation progress"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      {stages.map(([value, label], index) => (
        <li
          key={value}
          aria-current={
            index === currentIndex
              ? 'step'
              : undefined
          }
          className="min-w-0"
        >
          <div className={`h-1.5 rounded-full ${
            index <= currentIndex
              ? 'bg-teal-600'
              : 'bg-slate-200'
          }`} />

          <p className={`mt-2 text-xs ${
            index === currentIndex
              ? 'font-bold text-teal-700'
              : 'text-slate-500'
          }`}>
            {label}
          </p>
        </li>
      ))}
    </ol>
  )
}

export default function PatientQueueTracker({
  appointmentId,
  sessionId,
  onSnapshot,
}) {
  const [snapshot, setSnapshot] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()

    async function loadQueue() {
      try {
        const { data } = await api.get(
          `/queue/appointments/${appointmentId}/position`,
          {
            signal: controller.signal,
          }
        )

        if (controller.signal.aborted) return

        if (data.queue?.appointmentId !== appointmentId) {
          throw new Error('Invalid queue response')
        }

        setSnapshot(data.queue)
        setError('')

        onSnapshot?.(data.queue)
      } catch (err) {
        if (!controller.signal.aborted) {
          setSnapshot(null)
          setError(getErrorMessage(err))
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadQueue()

    return () => controller.abort()
  }, [appointmentId, revision, onSnapshot])

  const refresh = useCallback(() => {
    setLoading(true)
    setError('')
    setRevision(value => value + 1)
  }, [])

  // MEDIFLOW_PATIENT_REALTIME

  const realtimeStatus = useQueueRealtime(
    sessionId,
    refresh
  )

  const queue = snapshot

  const terminal = queue && [
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW',
  ].includes(queue.status)

  const inConsultation =
    queue?.status === 'IN_CONSULTATION'

  const canShowWait =
    queue?.status === 'CHECKED_IN' &&
    queue.queueAvailable

  const canShowServing =
    queue &&
    !terminal &&
    (
      inConsultation ||
      (queue.queueAvailable && queue.sessionStarted)
    )

  return (
    <section
      aria-label="Queue tracker"
      className="space-y-5 border-t border-slate-200 bg-slate-50 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Activity className="h-5 w-5 shrink-0 text-teal-600" />

          <h3 className="font-bold text-slate-900">
            Queue tracking
          </h3>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${
            loading ? 'animate-spin' : ''
          }`} />
          Refresh queue
        </button>
      </div>

      <RealtimeStatus status={realtimeStatus} />

      <Notice message={error} />

      {loading ? (
        <Loading text="Loading your queue position..." />
      ) : queue && (
        <>
          <div className="rounded-2xl bg-slate-900 p-5 text-center text-white">
            <p className="text-xs font-medium text-teal-300">
              Your appointment serial
            </p>

            <p className="mt-2 text-5xl font-black">
              {formatSerial(queue.serial)}
            </p>

            <div className="mt-3">
              <StatusBadge status={queue.status} />
            </div>

            <p className="mt-4 break-words text-sm text-slate-300">
              {getStatusMessage(queue)}
            </p>
          </div>

          <QueueProgress status={queue.status} />

          {!terminal && (
            <div className="grid grid-cols-2 gap-3">
              <QueueMetric
                label="Now serving"
                value={
                  canShowServing &&
                  Number.isFinite(queue.nowServing)
                    ? formatSerial(queue.nowServing)
                    : '—'
                }
                icon={Ticket}
              />

              <QueueMetric
                label="Patients ahead"
                value={
                  inConsultation
                    ? 0
                    : canShowWait &&
                      Number.isFinite(queue.patientsAhead)
                      ? queue.patientsAhead
                      : '—'
                }
                icon={UsersRound}
              />

              <QueueMetric
                label="Queue position"
                value={
                  inConsultation
                    ? 'In consultation'
                    : canShowWait &&
                      Number.isFinite(queue.queuePosition)
                      ? queue.queuePosition
                      : '—'
                }
                icon={Activity}
              />

              <QueueMetric
                label="Estimated waiting time"
                value={
                  inConsultation
                    ? '0 min'
                    : canShowWait &&
                      Number.isFinite(queue.estimatedWaitMinutes)
                      ? `${queue.estimatedWaitMinutes} min`
                      : '—'
                }
                icon={Clock3}
              />
            </div>
          )}

          {canShowWait && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
              Waiting times are estimates and may change
              depending on consultation progress.
              They are not guaranteed appointment times.
            </p>
          )}

          {queue.status === 'COMPLETED' && (
            <div className="flex items-start gap-3 rounded-xl bg-teal-50 p-4 text-sm text-teal-800">
              <CheckCircle2 className="h-5 w-5 shrink-0" />

              <div>
                <p className="font-semibold">
                  Consultation completed
                </p>

                {queue.completedAt && (
                  <p className="mt-1 text-xs">
                    {formatDate(queue.completedAt)}
                    {' at '}
                    {formatTime(queue.completedAt)}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-1 text-xs text-slate-500">
            <p className="break-words">
              {queue.session.branch.name}
              {' · '}
              {queue.session.doctor.name}
            </p>

            {queue.updatedAt && (
              <p>
                Last updated: {formatTime(queue.updatedAt)}
              </p>
            )}

            <p>
              {realtimeStatus === 'live'
                ? 'Queue changes refresh automatically.'
                : 'Use Refresh queue to retrieve the latest information.'}
            </p>
          </div>
        </>
      )}
    </section>
  )
}
