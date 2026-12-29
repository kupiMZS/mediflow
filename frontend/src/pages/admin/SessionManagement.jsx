import { useEffect, useState } from 'react'

import {
  CalendarDays,
  CalendarPlus,
  Activity,
  UsersRound,
  Clock,
  MapPin,
  Stethoscope,
  RefreshCw,
  Plus,
  Filter,
  CheckCircle2,
} from 'lucide-react'

import { Navigate } from 'react-router-dom'

import { useAuth } from '../../context/AuthContext'
import PortalLayout from '../../components/shared/PortalLayout'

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
  getErrorMessage,
} from '../../utils/format'

const emptyForm = {
  branchId: '',
  doctorId: '',
  startsAt: '',
  endsAt: '',
  capacity: '20',
}

const fieldClass =
  'w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50'

function dhakaDateTime(value) {
  return new Date(`${value}:00+06:00`)
}

function StatCard({
  label,
  value,
  icon: Icon,
  description,
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700">
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <p className="mt-4 text-xs font-medium text-slate-500 sm:text-sm">
        {label}
      </p>

      <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        {value}
      </p>

      <p className="mt-2 text-xs leading-relaxed text-slate-400">
        {description}
      </p>
    </article>
  )
}

function SessionCard({ session }) {
  const occupancy = Math.min(
    100,
    Math.round(
      (session.booked / session.capacity) * 100
    )
  )

  const bookable =
    session.status === 'OPEN' &&
    new Date(session.endsAt) > new Date()

  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-200">

      <div className="flex flex-wrap items-start justify-between gap-3">

        <div className="flex min-w-0 items-center gap-3">

          <div className="shrink-0 rounded-xl bg-teal-50 p-3 text-teal-700">
            <Stethoscope className="h-6 w-6" />
          </div>

          <div className="min-w-0">
            <h3 className="break-words font-bold text-slate-900">
              {session.doctor.user.name}
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              {session.doctor.specialization}
            </p>
          </div>

        </div>

        <StatusBadge status={session.status} />

      </div>

      <div className="mt-5 space-y-3 border-y border-slate-100 py-4">

        <div className="flex items-center gap-3 text-sm text-slate-600">
          <MapPin className="h-4 w-4 shrink-0 text-teal-600" />
          <span>{session.branch.name}</span>
        </div>

        <div className="flex items-center gap-3 text-sm text-slate-600">
          <CalendarDays className="h-4 w-4 shrink-0 text-teal-600" />
          <span>{formatDate(session.startsAt)}</span>
        </div>

        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Clock className="h-4 w-4 shrink-0 text-teal-600" />

          <span>
            {formatTime(session.startsAt)}
            {' – '}
            {formatTime(session.endsAt)}
            {formatDate(session.startsAt) !==
              formatDate(session.endsAt) &&
              ` (${formatDate(session.endsAt)})`}
          </span>
        </div>

      </div>

      <div className="mt-5">

        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-medium text-slate-500">
            Appointment occupancy
          </span>

          <span className="font-bold text-slate-800">
            {session.booked}/{session.capacity}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Appointment occupancy"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={occupancy}
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100"
        >
          <div
            style={{ width: `${occupancy}%` }}
            className={`h-full rounded-full transition-all ${
              occupancy >= 100
                ? 'bg-red-500'
                : occupancy >= 80
                  ? 'bg-amber-500'
                  : 'bg-teal-500'
            }`}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">

          <span className="text-slate-500">
            {occupancy}% occupied
          </span>

          <span className={`font-semibold ${
            bookable && session.available > 0
              ? 'text-teal-700'
              : 'text-slate-500'
          }`}>
            {bookable
              ? `${session.available} available slots`
              : 'Not accepting bookings'}
          </span>

        </div>

      </div>

    </article>
  )
}

function AdminSessionsContent() {
  const [sessions, setSessions] = useState([])
  const [branches, setBranches] = useState([])
  const [doctors, setDoctors] = useState([])

  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formError, setFormError] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [form, setForm] = useState(emptyForm)

  const [branchFilter, setBranchFilter] = useState('')
  const [doctorFilter, setDoctorFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  useEffect(() => {
    let active = true

    async function loadData() {
      setLoading(true)
      setError('')

      try {
        const [
          sessionResponse,
          branchResponse,
          doctorResponse,
        ] = await Promise.all([
          api.get('/sessions'),
          api.get('/branches'),
          api.get('/doctors'),
        ])

        if (!active) return

        setSessions(sessionResponse.data.sessions)
        setBranches(branchResponse.data.branches)
        setDoctors(doctorResponse.data.doctors)

      } catch (err) {
        if (active) {
          setError(getErrorMessage(err))
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadData()

    return () => {
      active = false
    }
  }, [refreshKey])

  const openSessions = sessions.filter(
    session =>
      session.status === 'OPEN' &&
      new Date(session.endsAt) > new Date()
  )

  const totalCapacity = openSessions.reduce(
    (sum, session) => sum + session.capacity,
    0
  )

  const availableSlots = openSessions.reduce(
    (sum, session) => sum + session.available,
    0
  )

  const filteredSessions = sessions.filter(session => {
    return (
      (!branchFilter ||
        session.branchId === branchFilter) &&
      (!doctorFilter ||
        session.doctorId === doctorFilter) &&
      (!statusFilter ||
        session.status === statusFilter)
    )
  })

  function refresh() {
    setRefreshKey(value => value + 1)
  }

  function updateForm(event) {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value,
    }))

    setFormError('')
  }

  function openCreateModal() {
    setForm(emptyForm)
    setFormError('')
    setSuccess('')
    setCreateOpen(true)
  }

  function closeCreateModal() {
    if (!submitting) {
      setCreateOpen(false)
      setFormError('')
    }
  }

  function clearFilters() {
    setBranchFilter('')
    setDoctorFilter('')
    setStatusFilter('')
  }

  async function createSession(event) {
    event.preventDefault()

    if (submitting) return

    setFormError('')
    setSuccess('')

    const startsAt = dhakaDateTime(form.startsAt)
    const endsAt = dhakaDateTime(form.endsAt)
    const capacity = Number(form.capacity)

    if (!form.branchId || !form.doctorId) {
      setFormError('Select a branch and doctor.')
      return
    }

    if (
      Number.isNaN(startsAt.getTime()) ||
      Number.isNaN(endsAt.getTime())
    ) {
      setFormError('Enter valid session dates and times.')
      return
    }

    if (startsAt <= new Date()) {
      setFormError('Session must start in the future.')
      return
    }

    if (endsAt <= startsAt) {
      setFormError('End time must be after start time.')
      return
    }

    if (
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 200
    ) {
      setFormError('Capacity must be between 1 and 200.')
      return
    }

    setSubmitting(true)

    try {
      await api.post('/sessions', {
        branchId: form.branchId,
        doctorId: form.doctorId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        capacity,
      })

      setCreateOpen(false)
      setForm(emptyForm)
      clearFilters()

      setSuccess('Consultation session created successfully.')

      refresh()

    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>

      {/* Hero section */}

      <section className="relative overflow-hidden rounded-3xl bg-slate-900 p-6 text-white sm:p-8">

        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-teal-500/20 blur-3xl" />

        <div className="relative">

          <span className="inline-flex items-center gap-2 rounded-full bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <Activity className="h-3.5 w-3.5" />
            Healthcare operations
          </span>

          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
            Manage consultation schedules
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
            Coordinate doctors, branches and appointment
            capacity from one administrative workspace.
          </p>

          <button
            type="button"
            onClick={openCreateModal}
            disabled={loading || !!error}
            className={`${primaryButton} mt-6 w-full sm:w-auto`}
          >
            <Plus className="h-5 w-5" />
            Create session
          </button>

        </div>

      </section>

      <Notice message={error} />

      <Notice message={success} success />

      {/* Statistics */}

      <section
        aria-label="Session statistics"
        className="grid grid-cols-2 gap-3 xl:grid-cols-4"
      >

        <StatCard
          label="Total sessions"
          value={loading || error ? '—' : sessions.length}
          icon={CalendarDays}
          description="Loaded consultation schedules"
        />

        <StatCard
          label="Open sessions"
          value={loading || error ? '—' : openSessions.length}
          icon={Activity}
          description="Open and not yet ended"
        />

        <StatCard
          label="Total capacity"
          value={loading || error ? '—' : totalCapacity}
          icon={UsersRound}
          description="Capacity of open sessions"
        />

        <StatCard
          label="Available slots"
          value={loading || error ? '—' : availableSlots}
          icon={CheckCircle2}
          description="Remaining capacity in open sessions"
        />

      </section>

      {/* Filters */}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-teal-600" />
            <h2 className="font-semibold">Filter sessions</h2>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className={secondaryButton}
          >
            <RefreshCw className={`h-4 w-4 ${
              loading ? 'animate-spin' : ''
            }`} />
            Refresh
          </button>

        </div>

        <div className="grid gap-4 md:grid-cols-3">

          <label className="min-w-0 space-y-2">
            <span className="text-xs font-semibold text-slate-600">
              Filter by branch
            </span>

            <select
              value={branchFilter}
              onChange={event =>
                setBranchFilter(event.target.value)
              }
              className={fieldClass}
            >
              <option value="">All branches</option>

              {branches.map(branch => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0 space-y-2">
            <span className="text-xs font-semibold text-slate-600">
              Filter by doctor
            </span>

            <select
              value={doctorFilter}
              onChange={event =>
                setDoctorFilter(event.target.value)
              }
              className={fieldClass}
            >
              <option value="">All doctors</option>

              {doctors.map(doctor => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0 space-y-2">
            <span className="text-xs font-semibold text-slate-600">
              Filter by status
            </span>

            <select
              value={statusFilter}
              onChange={event =>
                setStatusFilter(event.target.value)
              }
              className={fieldClass}
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>

        </div>

        <button
          type="button"
          onClick={clearFilters}
          className="mt-4 text-sm font-semibold text-teal-700 hover:underline"
        >
          Clear filters
        </button>

      </section>

      {/* Session list */}

      <section>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">

          <h2 className="text-xl font-bold">
            Session directory
          </h2>

          {!loading && !error && (
            <span className="text-sm text-slate-500">
              {filteredSessions.length} of {sessions.length} sessions
            </span>
          )}

        </div>

        {loading ? (
          <Loading text="Loading consultation sessions..." />
        ) : error ? (
          <EmptyState
            title="Unable to load sessions"
            description="Use Refresh to try again."
          />
        ) : filteredSessions.length === 0 ? (
          <EmptyState
            title="No sessions found"
            description="Change your filters or create a new consultation session."
          />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">

            {filteredSessions.map(session => (
              <SessionCard
                key={session.id}
                session={session}
              />
            ))}

          </div>
        )}

        {sessions.length >= 100 && (
          <p className="mt-4 text-xs text-slate-500">
            The current API returns up to 100 sessions.
            Statistics and filters apply to the loaded records.
          </p>
        )}

      </section>

      {/* Create session modal */}

      {createOpen && (
        <Modal
          title="Create consultation session"
          onClose={closeCreateModal}
          busy={submitting}
        >

          <div className="mb-5 flex items-start gap-3 rounded-xl bg-teal-50 p-4">

            <CalendarPlus className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />

            <p className="text-xs leading-relaxed text-teal-800">
              Schedule a consultation for an active doctor.
              All dates and times use Bangladesh time
              (UTC+06:00).
            </p>

          </div>

          <Notice message={formError} />

          <form
            onSubmit={createSession}
            className="mt-4 space-y-4"
          >

            <div className="block space-y-2">
              <label
                htmlFor="session-branch"
                className="text-sm font-semibold"
              >
                Branch
              </label>

              <select
                id="session-branch"
                name="branchId"
                value={form.branchId}
                onChange={updateForm}
                className={fieldClass}
                required
              >
                <option value="">Select a branch</option>

                {branches.map(branch => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="block space-y-2">
              <label
                htmlFor="session-doctor"
                className="text-sm font-semibold"
              >
                Doctor
              </label>

              <select
                id="session-doctor"
                name="doctorId"
                value={form.doctorId}
                onChange={updateForm}
                className={fieldClass}
                required
              >
                <option value="">Select a doctor</option>

                {doctors.map(doctor => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name} — {doctor.specialization}
                  </option>
                ))}
              </select>
            </div>

            <div className="block min-w-0 space-y-2">
              <label
                htmlFor="session-start"
                className="text-sm font-semibold"
              >
                Start date and time
              </label>

              <input
                type="datetime-local"
                id="session-start"
                name="startsAt"
                value={form.startsAt}
                onChange={updateForm}
                className={fieldClass}
                required
              />
            </div>

            <div className="block min-w-0 space-y-2">
              <label
                htmlFor="session-end"
                className="text-sm font-semibold"
              >
                End date and time
              </label>

              <input
                type="datetime-local"
                id="session-end"
                name="endsAt"
                value={form.endsAt}
                onChange={updateForm}
                className={fieldClass}
                required
              />
            </div>

            <div className="block space-y-2">
              <label
                htmlFor="session-capacity"
                className="text-sm font-semibold"
              >
                Appointment capacity
              </label>

              <input
                type="number"
                id="session-capacity"
                name="capacity"
                min="1"
                max="200"
                step="1"
                value={form.capacity}
                onChange={updateForm}
                className={fieldClass}
                required
              />

              <span className="block text-xs text-slate-500">
                Maximum number of appointments: 1–200.
              </span>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">

              <button
                type="button"
                onClick={closeCreateModal}
                disabled={submitting}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting}
                className={primaryButton}
              >
                <CalendarPlus className="h-4 w-4" />

                {submitting
                  ? 'Creating session...'
                  : 'Confirm session'}
              </button>

            </div>

          </form>

        </Modal>
      )}

    </>
  )
}

export default function SessionManagement() {
  const { user } = useAuth()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <PortalLayout
      title="Consultation sessions"
      subtitle="Administration and scheduling"
      roles={['ADMIN']}
    >
      <AdminSessionsContent />
    </PortalLayout>
  )
}
