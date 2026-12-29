import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'

import useNotifications
  from '../../hooks/useNotifications'

export default function NotificationBell() {
  const {
    unreadCount,
  } = useNotifications()

  const hasUnread =
    typeof unreadCount === 'number' &&
    unreadCount > 0

  return (
    <Link
      to="/patient/notifications"
      aria-label={
        unreadCount === null
          ? 'Notifications'
          : `Notifications, ${unreadCount} unread`
      }
      title="Notifications"
      data-testid="notification-bell"
      className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
    >
      <Bell
        aria-hidden="true"
        className="h-5 w-5"
      />

      {hasUnread && (
        <span
          aria-hidden="true"
          data-testid="notification-badge"
          className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-teal-600 px-1 text-[10px] font-bold text-white"
        >
          {unreadCount > 99
            ? '99+'
            : unreadCount}
        </span>
      )}
    </Link>
  )
}
