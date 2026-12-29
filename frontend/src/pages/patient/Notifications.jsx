import {
  useEffect,
  useState,
} from 'react'

import { Navigate } from 'react-router-dom'

import {
  Bell,
  BellRing,
  CalendarCheck,
  CalendarX,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  RefreshCw,
  AlertCircle,
  Clock3,
} from 'lucide-react'

import PortalLayout
  from '../../components/shared/PortalLayout'

import { useAuth }
  from '../../context/AuthContext'

import useNotifications
  from '../../hooks/useNotifications'

import api from '../../services/api'

const PAGE_SIZE = 10

const filters = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
]

const iconMap = {
  'Appointment confirmed': CalendarCheck,
  'Appointment cancelled': CalendarX,
  'Check-in successful': ClipboardCheck,
  "It's your turn": BellRing,
  'Consultation completed': CheckCircle2,
  'Appointment status updated': Clock3,
}

function formatDate(value) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return new Intl.DateTimeFormat('en-BD', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Dhaka',
  }).format(date)
}

function NotificationItem({
  notification,
  pending,
  onRead,
}) {
  const unread =
    notification.readAt === null

  const Icon =
    iconMap[notification.title] || Bell

  return (
    <article
      data-testid="notification-item"
      className={`flex min-w-0 items-start gap-3 rounded-2xl border p-4 sm:gap-4 sm:p-5 ${
        unread
          ? 'border-teal-100 bg-teal-50/50'
          : 'border-slate-200 bg-white'
      }`}
    >
      <div
        className={`shrink-0 rounded-xl p-3 ${
          unread
            ? 'bg-teal-100 text-teal-700'
            : 'bg-slate-100 text-slate-500'
        }`}
      >
        <Icon
          aria-hidden="true"
          className="h-5 w-5"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="break-words text-sm font-semibold text-slate-900">
            {notification.title}
          </h2>

          {unread && (
            <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
              New
            </span>
          )}
        </div>

        <p className="mt-1 break-words text-sm leading-relaxed text-slate-600">
          {notification.message}
        </p>

        <p className="mt-2 text-xs text-slate-500">
          {formatDate(notification.createdAt)}
        </p>

        {unread && (
          <button
            type="button"
            disabled={pending}
            onClick={() => onRead(notification.id)}
            className="mt-3 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />

            Mark as read
          </button>
        )}
      </div>
    </article>
  )
}

function NotificationContent({ token }) {
  const {
    unreadCount,
    revision,
    connectionStatus,
    refresh,
  } = useNotifications()

  const { logout } = useAuth()

  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)

  const [result, setResult] = useState(null)

  const [pending, setPending] =
    useState(false)

  const [actionError, setActionError] =
    useState('')

  const [manualRevision, setManualRevision] =
    useState(0)

  const queryKey = `${filter}:${page}`

  useEffect(() => {
    const controller =
      new AbortController()

    async function load() {
      try {
        const response =
          await api.get('/notifications', {
            headers: {
              Authorization: `Bearer ${token}`,
            },

            params: {
              page,
              limit: PAGE_SIZE,
              status: filter,
            },

            signal: controller.signal,
          })

        if (controller.signal.aborted) {
          return
        }

        const totalPages =
          response.data.pagination.totalPages

        if (page > Math.max(1, totalPages)) {
          setPage(Math.max(1, totalPages))
          return
        }

        setResult({
          queryKey,
          data: response.data,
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
            'Unable to load notifications. Please try again.',
        })
      }
    }

    load()

    return () => controller.abort()

  }, [
    token,
    filter,
    page,
    queryKey,
    revision,
    manualRevision,
    logout,
  ])

  const current =
    result?.queryKey === queryKey
      ? result
      : null

  const loading = !current

  const notifications =
    current?.data?.notifications || []

  const pagination =
    current?.data?.pagination

  function selectFilter(value) {
    setFilter(value)
    setPage(1)
  }

  async function updateReadStatus(path) {
    setPending(true)
    setActionError('')

    try {
      await api.patch(path, null, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      setManualRevision(
        previous => previous + 1
      )

      await refresh()
    } catch (error) {
      if (error.response?.status === 401) {
        logout()
        return
      }

      setActionError(
        error.response?.data?.message ||
        'Unable to update notifications.'
      )
    } finally {
      setPending(false)
    }
  }

  function reload() {
    setManualRevision(
      previous => previous + 1
    )

    refresh()
  }

  const live =
    connectionStatus === 'live'

  return (
    <PortalLayout
      title="Notifications"
      subtitle="Stay informed about your appointments."
      roles={['PATIENT']}
    >
      <div className="mx-auto max-w-4xl space-y-5">

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="mb-3 inline-flex rounded-xl bg-teal-50 p-3 text-teal-700">
                <Bell className="h-6 w-6" />
              </div>

              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Notification center
              </h1>

              <p
                aria-live="polite"
                className="mt-1 text-sm text-slate-500"
              >
                {unreadCount === null
                  ? 'Unread count unavailable'
                  : `${unreadCount} unread notifications`}
              </p>
            </div>

            <button
              type="button"
              disabled={
                pending ||
                !unreadCount
              }
              onClick={() =>
                updateReadStatus(
                  '/notifications/read-all'
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 sm:text-sm"
            >
              <CheckCheck className="h-4 w-4" />

              Mark all as read
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <span
              data-testid="notification-realtime-status"
              aria-live="polite"
              className={`inline-flex items-center gap-2 text-xs font-semibold ${
                live
                  ? 'text-teal-700'
                  : 'text-amber-700'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  live
                    ? 'bg-teal-500'
                    : 'bg-amber-500'
                }`}
              />

              {live
                ? 'Live notifications connected'
                : 'Automatic refresh available'}
            </span>

            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>
        </div>

        <div
          role="group"
          aria-label="Notification filters"
          className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1"
        >
          {filters.map(item => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() =>
                selectFilter(item.value)
              }
              className={`flex-1 rounded-lg px-2 py-2.5 text-sm font-semibold transition ${
                filter === item.value
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {actionError}
          </div>
        )}

        {loading ? (
          <div
            role="status"
            className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500"
          >
            Loading notifications...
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
              onClick={reload}
              className="mt-4 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Try again
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <Bell className="mx-auto mb-4 h-10 w-10 text-slate-300" />

            <h2 className="font-semibold text-slate-900">
              No notifications
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              {filter === 'unread'
                ? "You're all caught up."
                : 'Appointment updates will appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map(notification => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                pending={pending}
                onRead={id =>
                  updateReadStatus(
                    `/notifications/${id}/read`
                  )
                }
              />
            ))}
          </div>
        )}

        {pagination?.totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs text-slate-500">
              Page {pagination.page} of{' '}
              {pagination.totalPages}
            </p>

            <div className="flex items-center gap-2">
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

      </div>
    </PortalLayout>
  )
}

export default function Notifications() {
  const { user, token } = useAuth()

  if (!user || !token) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== 'PATIENT') {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <NotificationContent
      key={token}
      token={token}
    />
  )
}
