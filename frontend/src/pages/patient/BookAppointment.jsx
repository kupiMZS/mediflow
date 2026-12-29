import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Stethoscope,
  MapPin,
  CalendarDays,
  Clock3,
  HeartPulse,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react'

import api from '../../services/api'
import PortalLayout from '../../components/shared/PortalLayout'

import {
  Loading,
  Notice,
  EmptyState,
  Modal,
} from '../../components/shared/UI'

import {
  formatDate,
  formatTime,
  formatSerial,
  getErrorMessage,
} from '../../utils/format'

function BookingContent() {
  const [branches, setBranches] = useState([])
  const [sessions, setSessions] = useState([])
  const [appointments, setAppointments] = useState([])

  const [branchId, setBranchId] = useState('')
  const [doctorId, setDoctorId] = useState('')

  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [error, setError] = useState('')

  const [selected, setSelected] = useState(null)
  const [ticket, setTicket] = useState(null)
  const [busy, setBusy] = useState(false)
  const [bookingError, setBookingError] = useState('')

  const bookingLock = useRef(false)

  useEffect(() => {
    let active = true

    Promise.all([
      api.get('/branches'),
      api.get('/sessions'),
      api.get('/appointments'),
    ])
      .then(([branchRes, sessionRes, appointmentRes]) => {
        if (!active) return

        setBranches(branchRes.data.branches)
        setSessions(sessionRes.data.sessions)
        setAppointments(appointmentRes.data.appointments)
        setError('')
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
  }, [refreshKey])

  const doctors = Array.from(
    new Map(
      sessions
        .filter(s => !branchId || s.branchId === branchId)
        .map(s => [s.doctor.id, s.doctor])
    ).values()
  )

  const filteredSessions = sessions.filter(session =>
    (!branchId || session.branchId === branchId) &&
    (!doctorId || session.doctorId === doctorId)
  )

  const existingBookings = new Map(
    appointments.map(a => [a.sessionId, a.status])
  )

  function refresh() {
    setLoading(true)
    setRefreshKey(value => value + 1)
  }

  function openBooking(session) {
    setBookingError('')
    setSelected(session)
  }

  async function confirmBooking() {
    if (!selected || bookingLock.current) return

    bookingLock.current = true
    setBusy(true)
    setBookingError('')

    try {
      const response = await api.post('/appointments', {
        sessionId: selected.id,
      })

      setTicket(response.data.appointment)
      setSelected(null)
      refresh()
    } catch (err) {
      setBookingError(getErrorMessage(err))
      refresh()
    } finally {
      bookingLock.current = false
      setBusy(false)
    }
  }

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 p-7 text-white shadow-sm sm:p-10">

        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-teal-500/15 blur-3xl" />

        <HeartPulse className="absolute right-8 top-8 hidden h-32 w-32 text-teal-400/15 sm:block" />

        <div className="relative">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-teal-300">
            Your health, our priority
          </p>

          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Find your specialist.
          </h2>

          <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300">
            Choose a healthcare branch and consultation
            session. Book your appointment and receive
            your digital serial number instantly.
          </p>
        </div>
      </section>

      <Notice message={error} />

      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">

        <label className="space-y-2">
          <span className="text-xs font-semibold text-slate-600">
            Healthcare branch
          </span>

          <select
            value={branchId}
            onChange={event => {
              setBranchId(event.target.value)
              setDoctorId('')
            }}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-teal-500"
          >
            <option value="">All branches</option>

            {branches.map(branch => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs font-semibold text-slate-600">
            Doctor or specialist
          </span>

          <select
            value={doctorId}
            onChange={event => setDoctorId(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-teal-500"
          >
            <option value="">All specialists</option>

            {doctors.map(doctor => (
              <option key={doctor.id} value={doctor.id}>
                {doctor.user.name} — {doctor.specialization}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">
            Available consultations
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {filteredSessions.length} consultation sessions
          </p>
        </div>

        <button
          onClick={refresh}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-100 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading ? (
        <Loading text="Finding consultation sessions..." />
      ) : filteredSessions.length === 0 ? (
        <EmptyState
          title="No consultation sessions found"
          description="Try another branch or specialist, or check again later."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">

          {filteredSessions.map(session => {
            const existingStatus = existingBookings.get(session.id)

            const full = session.available <= 0

            const percentage = Math.min(
              100,
              session.booked / session.capacity * 100
            )

            return (
              <article
                key={session.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-200 hover:shadow-md"
              >
                <div className="flex items-center gap-3">

                  <div className="rounded-2xl bg-teal-50 p-3">
                    <Stethoscope className="h-7 w-7 text-teal-600" />
                  </div>

                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900">
                      {session.doctor.user.name}
                    </h3>

                    <p className="text-sm text-slate-500">
                      {session.doctor.specialization}
                    </p>
                  </div>
                </div>

                <div className="my-5 space-y-3 border-y border-slate-100 py-5 text-sm text-slate-600">

                  <p className="flex items-center gap-3">
                    <MapPin className="h-4 w-4 shrink-0 text-teal-600" />
                    {session.branch.name}
                  </p>

                  <p className="flex items-center gap-3">
                    <CalendarDays className="h-4 w-4 shrink-0 text-teal-600" />
                    {formatDate(session.startsAt)}
                  </p>

                  <p className="flex items-center gap-3">
                    <Clock3 className="h-4 w-4 shrink-0 text-teal-600" />
                    {formatTime(session.startsAt)} – {formatTime(session.endsAt)}
                  </p>
                </div>

                <div className="mb-5">
                  <div className="mb-2 flex justify-between text-xs font-medium">

                    <span className={full ? 'text-red-600' : 'text-teal-700'}>
                      {full ? 'Fully booked' : `${session.available} slots available`}
                    </span>

                    <span className="text-slate-500">
                      {session.booked}/{session.capacity}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        full ? 'bg-red-400' : 'bg-teal-500'
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>

                <button
                  disabled={full || Boolean(existingStatus)}
                  onClick={() => openBooking(session)}
                  className="mt-auto flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  {existingStatus === 'CANCELLED'
                    ? 'Previously cancelled'
                    : existingStatus
                      ? 'Already booked'
                      : full
                        ? 'Fully booked'
                        : 'Book appointment'}

                  {!full && !existingStatus && (
                    <ArrowRight className="h-4 w-4" />
                  )}
                </button>
              </article>
            )
          })}
        </div>
      )}

      {selected && (
        <Modal
          title="Confirm appointment"
          busy={busy}
          onClose={() => setSelected(null)}
        >
          <div className="space-y-3 rounded-xl bg-slate-50 p-5 text-sm">
            <p className="text-lg font-bold">
              {selected.doctor.user.name}
            </p>

            <p>{selected.doctor.specialization}</p>
            <p>{selected.branch.name}</p>
            <p>{formatDate(selected.startsAt)}</p>

            <p>
              {formatTime(selected.startsAt)} – {formatTime(selected.endsAt)}
            </p>
          </div>

          <p className="my-4 text-sm leading-relaxed text-slate-500">
            Your appointment serial will be assigned
            automatically after confirmation.
          </p>

          <Notice message={bookingError} />

          <button
            disabled={busy}
            onClick={confirmBooking}
            className="mt-4 w-full rounded-xl bg-teal-600 py-3 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {busy ? 'Confirming booking...' : 'Confirm booking'}
          </button>
        </Modal>
      )}

      {ticket && (
        <Modal
          title="Appointment confirmed"
          onClose={() => setTicket(null)}
        >
          <div className="text-center">

            <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-teal-600" />

            <p className="font-semibold text-teal-700">
              Your booking was successful!
            </p>

            <div className="my-5 rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50 p-6">

              <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">
                Your appointment serial
              </p>

              <p className="my-3 text-6xl font-black text-teal-700">
                {formatSerial(ticket.serial)}
              </p>

              <p className="font-semibold">
                {ticket.session.doctor.user.name}
              </p>

              <p className="mt-1 text-sm text-slate-600">
                {ticket.session.branch.name}
              </p>

              <p className="mt-3 text-sm text-slate-600">
                {formatDate(ticket.session.startsAt)}
              </p>

              <p className="text-sm text-slate-600">
                {formatTime(ticket.session.startsAt)}
              </p>
            </div>

            <Link
              to="/patient/appointments"
              className="block rounded-xl bg-teal-600 py-3 font-semibold text-white hover:bg-teal-700"
            >
              View my appointments
            </Link>
          </div>
        </Modal>
      )}
    </>
  )
}

export default function BookAppointment() {
  return (
    <PortalLayout
      title="Book an appointment"
      subtitle="Find the right healthcare professional"
      roles={['PATIENT']}
    >
      <BookingContent />
    </PortalLayout>
  )
}
