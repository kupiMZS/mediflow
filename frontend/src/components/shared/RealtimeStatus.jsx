const configurations = {
  idle: {
    label: 'Select a session for live updates',
    dot: 'bg-slate-400',
    color: 'text-slate-600',
  },

  connecting: {
    label: 'Connecting...',
    dot: 'animate-pulse bg-amber-500',
    color: 'text-amber-700',
  },

  subscribing: {
    label: 'Authorizing live updates...',
    dot: 'animate-pulse bg-amber-500',
    color: 'text-amber-700',
  },

  live: {
    label: 'Live updates connected',
    dot: 'bg-teal-500',
    color: 'text-teal-700',
  },

  offline: {
    label: 'Offline — manual refresh available',
    dot: 'bg-amber-500',
    color: 'text-amber-700',
  },

  unavailable: {
    label: 'Live updates unavailable',
    dot: 'bg-amber-500',
    color: 'text-amber-700',
  },

  denied: {
    label: 'Live subscription unavailable',
    dot: 'bg-red-500',
    color: 'text-red-700',
  },

  expired: {
    label: 'Authentication expired',
    dot: 'bg-red-500',
    color: 'text-red-700',
  },
}

export default function RealtimeStatus({ status }) {
  const config =
    configurations[status] ||
    configurations.unavailable

  return (
    <div
      aria-live="polite"
      data-testid="realtime-status"
      className={`inline-flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold ${config.color}`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${config.dot}`}
      />

      <span>{config.label}</span>
    </div>
  )
}
