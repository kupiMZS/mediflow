import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  UsersRound,
  UserRoundPlus,
  UserRound,
  Search,
  Phone,
  CalendarDays,
  MapPin,
  Stethoscope,
  CheckCircle2,
  CalendarPlus,
  RefreshCw,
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

const emptyForm = {
  name: '',
  phone: '',
  dateOfBirth: '',
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'

function PatientContent() {
  const [patients, setPatients] = useState([])
  const [branches, setBranches] = useState([])
  const [sessions, setSessions] = useState([])

  const [query, setQuery] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [registerOpen, setRegisterOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)

  const [selectedPatient, setSelectedPatient] = useState(null)
  const [branchId, setBranchId] = useState('')
  const [sessionId, setSessionId] = useState('')

  const [ticket, setTicket] = useState(null)
  const [busy, setBusy] = useState(false)
  const [modalError, setModalError] = useState('')

  const requestLock = useRef(false)

  useEffect(() => {
    let active = true

    Promise.all([
      searchTerm.length >= 2
        ? api.get('/patients', {
            params: { q: searchTerm },
          })
        : Promise.resolve({
            data: { patients: [] },
          }),
      api.get('/branches'),
      api.get('/sessions', {
        params: { status: 'OPEN' },
      }),
    ])
      .then(([patientRes, branchRes, sessionRes]) => {
        if (!active) return

        setPatients(patientRes.data.patients)
        setBranches(branchRes.data.branches)
        setSessions(sessionRes.data.sessions)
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
  }, [searchTerm, refreshKey])

  function refresh() {
    setLoading(true)
    setRefreshKey(value => value + 1)
  }

  function searchPatients(event) {
    event.preventDefault()

    const term = query.trim()

    if (term.length < 2) {
      setError('Enter at least 2 characters to search for a patient.')
      return
    }

    setError('')
    setSearchTerm(term)
    refresh()
  }

  function openRegistration() {
    setForm(emptyForm)
    setModalError('')
    setRegisterOpen(true)
  }

  function updateForm(event) {
    const { name, value } = event.target

    setForm(current => ({
      ...current,
      [name]: value,
    }))
  }

  async function registerPatient(event) {
    event.preventDefault()

    if (requestLock.current) return

    requestLock.current = true
    setBusy(true)
    setModalError('')

    try {
      const response = await api.post('/patients', {
        name: form.name.trim(),
        phone: form.phone.trim(),
        dateOfBirth: form.dateOfBirth,
      })

      setSuccess(
        `${response.data.patient.name} registered successfully.`
      )

      setRegisterOpen(false)
      setForm(emptyForm)
      setQuery(response.data.patient.phone)
      setSearchTerm(response.data.patient.phone)
      refresh()
    } catch (err) {
      setModalError(getErrorMessage(err))
    } finally {
      requestLock.current = false
      setBusy(false)
    }
  }

  const availableSessions = sessions.filter(session =>
    session.status === 'OPEN' &&
    new Date(session.endsAt) > new Date() &&
    session.available > 0
  )

  const filteredSessions = availableSessions.filter(
    session => !branchId || session.branchId === branchId
  )

  const selectedSession = sessions.find(
    session => session.id === sessionId
  )

  function openBooking(patient) {
    setSelectedPatient(patient)
    setBranchId(branches.length === 1 ? branches[0].id : '')
    setSessionId('')
    setModalError('')
  }

  async function bookAppointment(event) {
    event.preventDefault()

    if (
      !selectedPatient ||
      !sessionId ||
      requestLock.current
    ) return

    requestLock.current = true
    setBusy(true)
    setModalError('')

    try {
      const response = await api.post('/appointments', {
        patientId: selectedPatient.id,
        sessionId,
      })

      setTicket(response.data.appointment)
      setSelectedPatient(null)
      refresh()
    } catch (err) {
      setModalError(getErrorMessage(err))
      refresh()
    } finally {
      requestLock.current = false
      setBusy(false)
    }
  }

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 p-7 text-white sm:p-10">

        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full bg-teal-500/20 blur-3xl" />

        <UsersRound className="absolute right-10 top-8 hidden h-32 w-32 text-teal-400/10 sm:block" />

        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
            Reception workspace
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Manage patient visits.
          </h2>

          <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300">
            Register walk-in patients, find existing records
            and arrange consultations from one workspace.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {branches.map(branch => (
              <span
                key={branch.id}
                className="flex items-center gap-2 rounded-full border border-teal-400/20 bg-teal-400/10 px-3 py-2 text-xs text-teal-200"
              >
                <MapPin className="h-3.5 w-3.5" />
                {branch.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">

        {[
          {
            label: 'Matching patients',
            value: patients.length,
            icon: UsersRound,
          },
          {
            label: 'Available sessions',
            value: availableSessions.length,
            icon: CalendarDays,
          },
          {
            label: 'Assigned branches',
            value: branches.length,
            icon: MapPin,
          },
        ].map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                {label}
              </p>

              <div className="rounded-xl bg-teal-50 p-2.5">
                <Icon className="h-5 w-5 text-teal-600" />
              </div>
            </div>

            <p className="mt-3 text-3xl font-bold text-slate-900">
              {loading ? '—' : value}
            </p>
          </div>
        ))}
      </div>

      <Notice message={error} />
      <Notice message={success} success />

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5">

          <div>
            <h2 className="text-xl font-bold">
              Patient directory
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Find an existing patient or register a new one.
            </p>
          </div>

          <button
            onClick={openRegistration}
            className="flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <UserRoundPlus className="h-5 w-5" />
            Register patient
          </button>
        </div>

        <form
          onSubmit={searchPatients}
          className="flex flex-wrap gap-3 p-5"
        >
          <div className="relative min-w-48 flex-1">
            <Search className="absolute left-4 top-3.5 h-4 w-4 text-slate-400" />

            <input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search patient name or phone..."
              aria-label="Search patients"
              className={`${inputClass} pl-11`}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            Search
          </button>

          <button
            type="button"
            onClick={() => {
              setQuery('')
              setSearchTerm('')
              refresh()
            }}
            className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50"
            aria-label="Reset search and refresh"
          >
            <RefreshCw className="h-5 w-5 text-slate-600" />
          </button>
        </form>

        {loading ? (
          <Loading text="Loading patient records..." />
        ) : patients.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={searchTerm ? 'No patients found' : 'Find a patient'}
              description={searchTerm
                ? 'Try another search or register a new patient.'
                : 'Enter at least two characters of a patient name or phone number.'}
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">

            {patients.map(patient => (
              <article
                key={patient.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5 hover:bg-slate-50"
              >
                <div className="flex min-w-0 items-center gap-4">

                  <div className="shrink-0 rounded-xl bg-teal-50 p-3">
                    <UserRound className="h-6 w-6 text-teal-600" />
                  </div>

                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900">
                      {patient.name}
                    </h3>

                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">

                      <span className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5" />
                        {patient.phone}
                      </span>

                      <span className="flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {formatDate(patient.dateOfBirth)}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => openBooking(patient)}
                  className="flex items-center gap-2 rounded-xl bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-700 hover:bg-teal-100"
                >
                  <CalendarPlus className="h-4 w-4" />
                  Book appointment
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <Link
        to="/reception/appointments"
        className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-teal-400"
      >
        <div>
          <h3 className="font-bold">
            Manage existing appointments
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            View and cancel bookings in your assigned branches.
          </p>
        </div>

        <ArrowRight className="h-5 w-5 text-teal-600" />
      </Link>

      {registerOpen && (
        <Modal
          title="Register new patient"
          busy={busy}
          onClose={() => setRegisterOpen(false)}
        >
          <form
            onSubmit={registerPatient}
            className="space-y-4"
          >
            <label className="block space-y-2">
              <span className="text-sm font-semibold">
                Full name
              </span>

              <input
                required
                name="name"
                value={form.name}
                onChange={updateForm}
                minLength={2}
                maxLength={100}
                placeholder="Enter patient name"
                className={inputClass}
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold">
                Phone number
              </span>

              <input
                required
                type="tel"
                name="phone"
                value={form.phone}
                onChange={updateForm}
                placeholder="01XXXXXXXXX"
                className={inputClass}
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold">
                Date of birth
              </span>

              <input
                required
                type="date"
                name="dateOfBirth"
                value={form.dateOfBirth}
                onChange={updateForm}
                max={today}
                className={inputClass}
              />
            </label>

            <p className="rounded-xl bg-teal-50 p-4 text-xs leading-relaxed text-teal-800">
              Walk-in patients can receive appointments
              without creating an online account.
              Use fictional information in this demonstration.
            </p>

            <Notice message={modalError} />

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-teal-600 py-3 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {busy ? 'Registering...' : 'Register patient'}
            </button>
          </form>
        </Modal>
      )}

      {selectedPatient && (
        <Modal
          title="Book patient appointment"
          busy={busy}
          onClose={() => setSelectedPatient(null)}
        >
          <form
            onSubmit={bookAppointment}
            className="space-y-4"
          >
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
              <UserRound className="h-7 w-7 text-teal-600" />

              <div>
                <p className="font-bold">
                  {selectedPatient.name}
                </p>

                <p className="text-sm text-slate-500">
                  {selectedPatient.phone}
                </p>
              </div>
            </div>

            <label className="block space-y-2">
              <span className="text-sm font-semibold">
                Healthcare branch
              </span>

              <select
                value={branchId}
                onChange={event => {
                  setBranchId(event.target.value)
                  setSessionId('')
                }}
                className={inputClass}
              >
                <option value="">All assigned branches</option>

                {branches.map(branch => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold">
                Consultation session
              </span>

              <select
                required
                value={sessionId}
                onChange={event => setSessionId(event.target.value)}
                className={inputClass}
              >
                <option value="">Select a session</option>

                {filteredSessions.map(session => (
                  <option key={session.id} value={session.id}>
                    {session.doctor.user.name}
                    {' — '}
                    {formatDate(session.startsAt)}
                    {' '}
                    {formatTime(session.startsAt)}
                    {' — '}
                    {session.available} slots
                  </option>
                ))}
              </select>
            </label>

            {filteredSessions.length === 0 && (
              <Notice message="No available sessions in this branch." />
            )}

            {selectedSession && (
              <div className="space-y-2 rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm">

                <p className="flex items-center gap-2 font-bold text-teal-800">
                  <Stethoscope className="h-5 w-5" />
                  {selectedSession.doctor.user.name}
                </p>

                <p>{selectedSession.doctor.specialization}</p>
                <p>{selectedSession.branch.name}</p>
                <p>{formatDate(selectedSession.startsAt)}</p>

                <p>
                  {formatTime(selectedSession.startsAt)}
                  {' – '}
                  {formatTime(selectedSession.endsAt)}
                </p>

                <p className="font-semibold text-teal-700">
                  {selectedSession.available} slots available
                </p>
              </div>
            )}

            <Notice message={modalError} />

            <button
              type="submit"
              disabled={busy || !sessionId}
              className="w-full rounded-xl bg-teal-600 py-3 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {busy ? 'Booking...' : 'Confirm appointment'}
            </button>
          </form>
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
              Appointment booked successfully
            </p>

            <div className="my-5 rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50 p-6">

              <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">
                Appointment serial
              </p>

              <p className="my-3 text-6xl font-black text-teal-700">
                {formatSerial(ticket.serial)}
              </p>

              <p className="text-lg font-bold">
                {ticket.patient.name}
              </p>

              <p className="mt-2 text-sm">
                {ticket.session.doctor.user.name}
              </p>

              <p className="text-sm text-slate-500">
                {ticket.session.branch.name}
              </p>

              <p className="mt-3 text-sm">
                {formatDate(ticket.session.startsAt)}
                {' · '}
                {formatTime(ticket.session.startsAt)}
              </p>
            </div>

            <Link
              to="/reception/appointments"
              className="block rounded-xl bg-teal-600 py-3 font-semibold text-white hover:bg-teal-700"
            >
              View appointments
            </Link>
          </div>
        </Modal>
      )}
    </>
  )
}

export default function PatientManagement() {
  return (
    <PortalLayout
      title="Patient management"
      subtitle="Patient registration and assisted booking"
      roles={['RECEPTIONIST']}
    >
      <PatientContent />
    </PortalLayout>
  )
}
