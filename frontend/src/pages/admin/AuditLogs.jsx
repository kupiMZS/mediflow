import {
  useEffect,
  useState,
} from 'react'

import { Navigate } from 'react-router-dom'

import {
  Activity,
  ShieldCheck,
  Clock3,
  UsersRound,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  ClipboardList,
  Filter,
} from 'lucide-react'

import PortalLayout
  from '../../components/shared/PortalLayout'

import { useAuth }
  from '../../context/AuthContext'

import api from '../../services/api'

const PAGE_SIZE = 20

const emptyFilters = {
  search: '',
  action: '',
  entity: '',
  from: '',
  to: '',
}

const defaultActions = [
  'APPOINTMENT_BOOKED',
  'APPOINTMENT_CANCELLED',
  'PATIENT_CHECKED_IN',
  'PATIENT_CALLED',
  'CONSULTATION_COMPLETED',
  'APPOINTMENT_NO_SHOW',
  'SESSION_CREATED',
  'PATIENT_REGISTERED',
]

const actionColors = {
  APPOINTMENT_BOOKED:
    'bg-teal-100 text-teal-800',

  APPOINTMENT_CANCELLED:
    'bg-red-100 text-red-800',

  PATIENT_CHECKED_IN:
    'bg-blue-100 text-blue-800',

  PATIENT_CALLED:
    'bg-indigo-100 text-indigo-800',

  CONSULTATION_COMPLETED:
    'bg-emerald-100 text-emerald-800',

  APPOINTMENT_NO_SHOW:
    'bg-amber-100 text-amber-800',

  SESSION_CREATED:
    'bg-violet-100 text-violet-800',

  PATIENT_REGISTERED:
    'bg-cyan-100 text-cyan-800',
}

const controlClass =
  'w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'

function formatAction(value) {
  return value
    .split('_')
    .map(word =>
      word.charAt(0).toUpperCase() +
      word.slice(1).toLowerCase()
    )
    .join(' ')
}

function formatDate(value) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Unavailable'
  }

  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Dhaka',
  }).format(date)
}

function buildParams(filters, page) {
  const params = {
    page,
    limit: PAGE_SIZE,
  }

  if (filters.search.trim()) {
    params.search = filters.search.trim()
  }

  if (filters.action) {
    params.action = filters.action
  }

  if (filters.entity) {
    params.entity = filters.entity
  }

  // Date inputs represent calendar dates
  // in the application's Bangladesh timezone.
  if (filters.from) {
    params.from = new Date(
      `${filters.from}T00:00:00+06:00`
    ).toISOString()
  }

  if (filters.to) {
    const end = new Date(
      `${filters.to}T00:00:00+06:00`
    )

    end.setUTCDate(end.getUTCDate() + 1)

    params.to = end.toISOString()
  }

  return params
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">

        <p className="text-sm font-medium text-slate-500">
          {label}
        </p>

        <div
          className={`shrink-0 rounded-xl p-2.5 ${color}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <p className="mt-4 break-words text-2xl font-bold text-slate-900 sm:text-3xl">
        {value === undefined ||
          value === null
          ? '—'
          : value.toLocaleString()}
      </p>
    </div>
  )
}

function AuditCard({ log }) {
  const color =
    actionColors[log.action] ||
    'bg-slate-100 text-slate-700'

  return (
    <article
      data-testid="audit-record"
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">

        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 font-bold text-teal-700">
            {log.actor?.name?.charAt(0)
              .toUpperCase() || '?'}
          </div>

          <div className="min-w-0">
            <h3 className="break-words text-sm font-semibold text-slate-900">
              {log.actor?.name || 'Unknown actor'}
            </h3>

            <p className="text-xs text-slate-500">
              {log.actor?.role || 'Unknown role'}
            </p>
          </div>
        </div>

        <time
          dateTime={log.createdAt}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500"
        >
          <Clock3 className="h-3.5 w-3.5 shrink-0" />

          {formatDate(log.createdAt)}
        </time>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">

        <span
          className={`max-w-full break-all rounded-full px-3 py-1 text-xs font-semibold ${color}`}
        >
          {formatAction(log.action)}
        </span>

        <span className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600">
          {log.entity}
        </span>
      </div>

      <details className="mt-4 rounded-xl border border-slate-100 bg-slate-50">
        <summary className="cursor-pointer px-3 py-2.5 text-xs font-semibold text-slate-600">
          View details
        </summary>

        <dl className="space-y-3 border-t border-slate-100 p-3 text-xs">

          <div>
            <dt className="font-semibold text-slate-500">
              Audit record ID
            </dt>

            <dd className="mt-1 break-all text-slate-700">
              {log.id}
            </dd>
          </div>

          <div>
            <dt className="font-semibold text-slate-500">
              Actor ID
            </dt>

            <dd className="mt-1 break-all text-slate-700">
              {log.actorId}
            </dd>
          </div>

          <div>
            <dt className="font-semibold text-slate-500">
              Entity ID
            </dt>

            <dd className="mt-1 break-all text-slate-700">
              {log.entityId || 'Not applicable'}
            </dd>
          </div>

          {log.details?.status && (
            <div>
              <dt className="font-semibold text-slate-500">
                Appointment status
              </dt>

              <dd className="mt-1 text-slate-700">
                {formatAction(log.details.status)}
              </dd>
            </div>
          )}

          {log.details?.sessionId && (
            <div>
              <dt className="font-semibold text-slate-500">
                Session ID
              </dt>

              <dd className="mt-1 break-all text-slate-700">
                {log.details.sessionId}
              </dd>
            </div>
          )}

        </dl>
      </details>
    </article>
  )
}

function AuditContent({ token }) {
  const { logout } = useAuth()

  const [draft, setDraft] =
    useState(emptyFilters)

  const [filters, setFilters] =
    useState(emptyFilters)

  const [page, setPage] =
    useState(1)

  const [revision, setRevision] =
    useState(0)

  const [result, setResult] =
    useState(null)

  const [statsResult, setStatsResult] =
    useState(null)

  const [filterError, setFilterError] =
    useState('')

  const queryKey = JSON.stringify({
    filters,
    page,
    revision,
  })

  useEffect(() => {
    const controller =
      new AbortController()

    async function loadRecords() {
      try {
        const response = await api.get(
          '/audit-logs',
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },

            params: buildParams(
              filters,
              page
            ),

            signal: controller.signal,
          }
        )

        if (controller.signal.aborted) {
          return
        }

        const data = response.data

        if (
          page > Math.max(
            1,
            data.pagination.totalPages
          )
        ) {
          setPage(
            Math.max(
              1,
              data.pagination.totalPages
            )
          )

          return
        }

        setResult({
          queryKey,
          data,
          error: '',
        })
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        if (error.response?.status === 401) {
          logout()
          return
        }

        setResult({
          queryKey,
          data: null,

          error:
            error.response?.status === 403
              ? 'You are not authorized to view audit logs.'
              : 'Unable to load audit records. Please try again.',
        })
      }
    }

    loadRecords()

    return () => controller.abort()

  }, [
    filters,
    page,
    queryKey,
    token,
    logout,
  ])

  useEffect(() => {
    const controller =
      new AbortController()

    async function loadStats() {
      try {
        const response = await api.get(
          '/audit-logs/stats',
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },

            signal: controller.signal,
          }
        )

        if (!controller.signal.aborted) {
          setStatsResult({
            data: response.data,
            error: '',
          })
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        if (error.response?.status === 401) {
          logout()
          return
        }

        setStatsResult({
          data: null,
          error: 'Activity statistics unavailable.',
        })
      }
    }

    loadStats()

    return () => controller.abort()

  }, [
    token,
    revision,
    logout,
  ])

  const current =
    result?.queryKey === queryKey
      ? result
      : null

  const loading = !current

  const logs =
    current?.data?.logs || []

  const pagination =
    current?.data?.pagination

  const stats =
    statsResult?.data

  const availableActions = [
    ...new Set([
      ...defaultActions,
      ...(stats?.actions || [])
        .map(item => item.action),
    ]),
  ]

  function changeFilter(name, value) {
    setDraft(previous => ({
      ...previous,
      [name]: value,
    }))

    setFilterError('')
  }

  function applyFilters(event) {
    event.preventDefault()

    if (
      draft.from &&
      draft.to &&
      draft.from > draft.to
    ) {
      setFilterError(
        'End date cannot be before start date.'
      )

      return
    }

    setFilterError('')
    setFilters({ ...draft })
    setPage(1)

    setRevision(previous => previous + 1)
  }

  function resetFilters() {
    setDraft(emptyFilters)
    setFilters(emptyFilters)
    setFilterError('')
    setPage(1)

    setRevision(previous => previous + 1)
  }

  function refresh() {
    setRevision(previous => previous + 1)
  }

  return (
    <PortalLayout
      title="Audit logs"
      subtitle="Monitor recorded system activity."
      roles={['ADMIN']}
    >
      <div className="space-y-6">

        <section className="rounded-2xl border border-teal-100 bg-teal-50 p-5 sm:p-6">

          <div className="flex flex-wrap items-center justify-between gap-4">

            <div className="flex min-w-0 items-start gap-3">

              <div className="shrink-0 rounded-xl bg-teal-100 p-3 text-teal-700">
                <ShieldCheck className="h-6 w-6" />
              </div>

              <div className="min-w-0">
                <h2 className="text-xl font-bold text-teal-950">
                  Activity overview
                </h2>

                <p className="mt-1 text-sm text-teal-800">
                  Review actions recorded across MediFlow.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-teal-700 shadow-sm hover:bg-teal-100"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>
        </section>

        <section
          aria-label="Audit statistics"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          <StatCard
            label="Total events"
            value={stats?.totalEvents}
            icon={Activity}
            color="bg-teal-50 text-teal-700"
          />

          <StatCard
            label="Last 24 hours"
            value={stats?.last24Hours}
            icon={Clock3}
            color="bg-blue-50 text-blue-700"
          />

          <StatCard
            label="Unique actors"
            value={stats?.uniqueActors}
            icon={UsersRound}
            color="bg-violet-50 text-violet-700"
          />
        </section>

        {statsResult?.error && (
          <p role="alert" className="text-sm text-red-600">
            {statsResult.error}
          </p>
        )}

        <form
          onSubmit={applyFilters}
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
        >
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <Filter className="h-4 w-4 text-teal-600" />
            Filter activity
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

            <label className="min-w-0 text-xs font-semibold text-slate-600">
              Search activity

              <div className="relative mt-1.5">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />

                <input
                  type="search"
                  maxLength={100}
                  placeholder="Actor, action or entity"
                  value={draft.search}
                  onChange={event =>
                    changeFilter(
                      'search',
                      event.target.value
                    )
                  }
                  className={`${controlClass} pl-9`}
                />
              </div>
            </label>

            <label className="min-w-0 text-xs font-semibold text-slate-600">
              Action

              <select
                aria-label="Action"
                value={draft.action}
                onChange={event =>
                  changeFilter(
                    'action',
                    event.target.value
                  )
                }
                className={`${controlClass} mt-1.5`}
              >
                <option value="">
                  All actions
                </option>

                {availableActions.map(action => (
                  <option
                    key={action}
                    value={action}
                  >
                    {formatAction(action)}
                  </option>
                ))}
              </select>
            </label>

            <label className="min-w-0 text-xs font-semibold text-slate-600">
              Entity

              <select
                aria-label="Entity"
                value={draft.entity}
                onChange={event =>
                  changeFilter(
                    'entity',
                    event.target.value
                  )
                }
                className={`${controlClass} mt-1.5`}
              >
                <option value="">
                  All entities
                </option>
                <option value="Appointment">
                  Appointment
                </option>
                <option value="Session">
                  Session
                </option>
                <option value="Patient">
                  Patient
                </option>
              </select>
            </label>

            <label className="min-w-0 text-xs font-semibold text-slate-600">
              From date

              <input
                type="date"
                value={draft.from}
                onChange={event =>
                  changeFilter(
                    'from',
                    event.target.value
                  )
                }
                className={`${controlClass} mt-1.5`}
              />
            </label>

            <label className="min-w-0 text-xs font-semibold text-slate-600">
              To date

              <input
                type="date"
                value={draft.to}
                onChange={event =>
                  changeFilter(
                    'to',
                    event.target.value
                  )
                }
                className={`${controlClass} mt-1.5`}
              />
            </label>

          </div>

          <p className="mt-3 text-xs text-slate-500">
            Date filters use Bangladesh time.
          </p>

          {filterError && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {filterError}
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2">

            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Apply filters
            </button>

            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Reset filters
            </button>

          </div>
        </form>

        <section aria-label="Audit records">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">

            <h2 className="text-lg font-bold text-slate-900">
              Activity history
            </h2>

            {pagination && (
              <p aria-live="polite" className="text-sm text-slate-500">
                {pagination.total} records found
              </p>
            )}
          </div>

          {loading ? (
            <div
              role="status"
              className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500"
            >
              Loading audit records...
            </div>
          ) : current?.error ? (
            <div
              role="alert"
              className="rounded-2xl border border-red-100 bg-white p-8 text-center"
            >
              <AlertCircle className="mx-auto mb-3 h-8 w-8 text-red-500" />

              <p className="text-sm text-slate-600">
                {current.error}
              </p>

              <button
                type="button"
                onClick={refresh}
                className="mt-4 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Try again
              </button>
            </div>
          ) : logs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">

              <ClipboardList className="mx-auto mb-4 h-10 w-10 text-slate-300" />

              <h3 className="font-semibold text-slate-900">
                No audit records
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                No recorded activity matches the current filters.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 xl:grid-cols-2">
              {logs.map(log => (
                <AuditCard
                  key={log.id}
                  log={log}
                />
              ))}
            </div>
          )}

          {pagination?.totalPages > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">

              <p className="text-xs text-slate-500">
                Page {pagination.page} of{' '}
                {pagination.totalPages}
              </p>

              <div className="flex gap-2">

                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={page <= 1}
                  onClick={() =>
                    setPage(previous => previous - 1)
                  }
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-40"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  aria-label="Next page"
                  disabled={
                    page >= pagination.totalPages
                  }
                  onClick={() =>
                    setPage(previous => previous + 1)
                  }
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-40"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>

              </div>
            </div>
          )}

        </section>

      </div>
    </PortalLayout>
  )
}

export default function AuditLogs() {
  const {
    user,
    token,
  } = useAuth()

  if (!user || !token) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <AuditContent
      key={token}
      token={token}
    />
  )
}
