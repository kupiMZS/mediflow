import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'

import {
  ArrowRight,
  LoaderCircle,
  ShieldCheck,
  CalendarDays,
  Activity,
  UserRound,
  Stethoscope,
  Headset,
  Eye,
  EyeOff,
} from 'lucide-react'

import Brand from '../components/Brand'
import { useAuth } from '../context/AuthContext'

const demos = import.meta.env.DEV ? [
  {
    role: 'Patient',
    icon: UserRound,
    email: 'patient@mediflow.demo',
    password: 'DemoPatient123!',
  },
  {
    role: 'Doctor',
    icon: Stethoscope,
    email: 'doctor@mediflow.demo',
    password: 'DemoDoctor123!',
  },
  {
    role: 'Receptionist',
    icon: Headset,
    email: 'reception@mediflow.demo',
    password: 'DemoReception123!',
  },
  {
    role: 'Admin',
    icon: ShieldCheck,
    email: 'admin@mediflow.demo',
    password: 'DemoAdmin123!',
  },
] : []

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const { user, login } = useAuth()
  const navigate = useNavigate()

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (loading) return

    setLoading(true)
    setError('')

    try {
      await login(email, password)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to connect. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-2">

      <section className="relative hidden overflow-hidden lg:flex flex-col justify-between bg-slate-950 text-white p-12 xl:p-16">

        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-teal-500/10 blur-3xl" />

        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="relative">
          <Brand light />
        </div>

        <div className="relative py-12">

          <span className="inline-flex items-center gap-2 rounded-full border border-teal-500/20 bg-teal-500/10 px-4 py-2 text-xs font-semibold text-teal-300">
            <span className="h-2 w-2 rounded-full bg-teal-400" />
            SMART HEALTHCARE PLATFORM
          </span>

          <h1 className="mt-8 text-5xl xl:text-7xl font-bold leading-tight tracking-tight">
            Healthcare
            <br />
            without the
            <br />
            <span className="text-teal-400">
              wait.
            </span>
          </h1>

          <p className="mt-6 max-w-md text-lg leading-relaxed text-slate-400">
            A connected healthcare experience for patients,
            doctors and diagnostic center teams.
          </p>

          <div className="mt-10 space-y-5">

            {[
              {
                icon: CalendarDays,
                title: 'Smart appointment booking',
              },
              {
                icon: Activity,
                title: 'Real-time patient queues',
              },
              {
                icon: ShieldCheck,
                title: 'Secure role-based access',
              },
            ].map(({ icon: Icon, title }) => (
              <div
                key={title}
                className="flex items-center gap-4 text-slate-300"
              >
                <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                  <Icon className="text-teal-400" size={20} />
                </div>
                <span>{title}</span>
              </div>
            ))}

          </div>
        </div>

        <div className="relative text-sm text-slate-500">
          MediFlow Healthcare Platform · 2026
        </div>
      </section>

      <section className="flex items-center justify-center bg-slate-50 px-6 py-12">

        <div className="w-full max-w-md">

          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-teal-700 hover:text-teal-900"
          >
            <span aria-hidden="true">←</span>
            Back to MediFlow
          </Link>


          <div className="mb-10 lg:hidden">
            <Brand />
          </div>

          <div className="mb-8">

            <div className="inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
              Healthcare workspace
            </div>

            <h2 className="mt-4 text-4xl font-bold tracking-tight text-slate-900">
              Welcome back
            </h2>

            <p className="mt-3 text-slate-500">
              Enter your credentials to access MediFlow.
            </p>

          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Email address
              </label>

              <input
                id="email"
                type="email"
                required
                autoComplete="username"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              />
            </div>

            <div>

              <label
                htmlFor="password"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Password
              </label>

              <div className="relative">

                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 pr-12 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />

                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword
                    ? <EyeOff size={19} />
                    : <Eye size={19} />
                  }
                </button>

              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 py-3.5 font-semibold text-white shadow-lg shadow-teal-700/10 transition hover:bg-teal-800 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <LoaderCircle size={20} className="animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight size={18} />
                </>
              )}
            </button>

          </form>

          {import.meta.env.DEV && (
          <div className="mt-8 border-t border-slate-200 pt-6">

            <p className="mb-4 text-center text-sm text-slate-500">
              Explore with a demo account
            </p>

            <div className="grid grid-cols-2 gap-3">

              {demos.map((demo) => (
                <button
                  key={demo.role}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setEmail(demo.email)
                    setPassword(demo.password)
                    setError('')
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-medium text-slate-700 transition hover:border-teal-500 hover:bg-teal-50"
                >
                  <demo.icon size={17} className="text-teal-700" />
                  {demo.role}
                </button>
              ))}

            </div>

          </div>
          )}

          <p className="mt-5 text-center text-xs text-slate-400">
            Demonstration environment. All patient data is fictional.
          </p>

        </div>

      </section>
    </main>
  )
}
