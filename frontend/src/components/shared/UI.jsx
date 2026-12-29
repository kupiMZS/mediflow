import {
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  CalendarDays,
  X,
} from 'lucide-react'

export function Loading({ text = 'Loading...' }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-slate-500">
      <LoaderCircle className="h-8 w-8 animate-spin text-teal-600" />
      <p className="text-sm">{text}</p>
    </div>
  )
}

export function Notice({ message, success = false }) {
  if (!message) return null

  const Icon = success ? CheckCircle2 : AlertCircle

  return (
    <div
      role={success ? 'status' : 'alert'}
      className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
        success
          ? 'border-teal-200 bg-teal-50 text-teal-800'
          : 'border-red-200 bg-red-50 text-red-700'
      }`}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <p>{message}</p>
    </div>
  )
}

export function EmptyState({
  title = 'Nothing to display',
  description,
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <CalendarDays className="mx-auto mb-4 h-10 w-10 text-slate-300" />

      <h3 className="font-semibold text-slate-800">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
        {description}
      </p>
    </div>
  )
}

const statusStyles = {
  BOOKED: 'bg-blue-50 text-blue-700',
  CHECKED_IN: 'bg-amber-50 text-amber-700',
  IN_CONSULTATION: 'bg-violet-50 text-violet-700',
  COMPLETED: 'bg-teal-50 text-teal-700',
  CANCELLED: 'bg-red-50 text-red-700',
  NO_SHOW: 'bg-slate-100 text-slate-600',
  OPEN: 'bg-teal-50 text-teal-700',
  CLOSED: 'bg-slate-100 text-slate-600',
}

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        statusStyles[status] ||
        'bg-slate-100 text-slate-600'
      }`}
    >
      {status.replaceAll('_', ' ')}
    </span>
  )
}

export function Modal({
  title,
  children,
  onClose,
  busy = false,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">
            {title}
          </h2>

          <button
            type="button"
            aria-label="Close dialog"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {children}
      </section>
    </div>
  )
}
