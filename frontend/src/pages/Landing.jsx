import { useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Headset,
  Bell,
  Database,
  Layers,
  Menu,
  X,
  CodeXml,
  ChevronRight,
  Building2,
  Zap,
} from 'lucide-react'

import Brand from '../components/Brand'
import { useAuth } from '../context/AuthContext'
import '../styles/landing.css'

const portals = [
  {
    name: 'Patient',
    icon: UserRound,
    title: 'Your healthcare. Your time.',
    description: 'Book appointments, track your queue position and receive private notifications.',
    image: '/showcase/patient.webp',
    features: [
      'Smart appointment booking',
      'Live queue tracking',
      'Private notifications',
    ],
  },
  {
    name: 'Receptionist',
    icon: Headset,
    title: 'Every arrival, organized.',
    description: 'Manage patient records, appointments and check-ins from one connected workspace.',
    image: '/showcase/receptionist.webp',
    features: [
      'Patient registration',
      'Branch appointment management',
      'Real-time check-ins',
    ],
  },
  {
    name: 'Doctor',
    icon: Stethoscope,
    title: 'More focus on patient care.',
    description: 'Manage consultation sessions and move patients through a coordinated live queue.',
    image: '/showcase/doctor.webp',
    features: [
      'Live consultation queues',
      'Call next patient',
      'Consultation management',
    ],
  },
  {
    name: 'Administrator',
    icon: ShieldCheck,
    title: 'Complete operational visibility.',
    description: 'Manage consultation schedules, branch capacity and administrative activity.',
    image: '/showcase/admin.webp',
    features: [
      'Session management',
      'Capacity monitoring',
      'Persistent audit logs',
    ],
  },
]

const features = [
  {
    icon: CalendarDays,
    title: 'Intelligent scheduling',
    text: 'Concurrency-safe booking prevents duplicate appointments and protects session capacity.',
  },
  {
    icon: Activity,
    title: 'Real-time queues',
    text: 'Connected workspaces receive queue updates after successful database transactions.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-based security',
    text: 'Dedicated permissions protect patient information and administrative operations.',
  },
  {
    icon: Bell,
    title: 'Private notifications',
    text: 'Patients receive personal appointment updates with persistent notification history.',
  },
  {
    icon: Building2,
    title: 'Multi-branch operations',
    text: 'Coordinate doctors, consultation sessions and reception teams across branches.',
  },
  {
    icon: Database,
    title: 'Reliable architecture',
    text: 'Transactional consistency, persistent audit records and automated regression testing.',
  },
]

const workflow = [
  { icon: CalendarDays, title: 'Book', text: 'Choose a consultation session.' },
  { icon: CheckCircle2, title: 'Check in', text: 'Confirm your arrival.' },
  { icon: Clock, title: 'Track', text: 'Follow your live queue position.' },
  { icon: Stethoscope, title: 'Consult', text: 'Attend your consultation.' },
]

export default function Landing() {
  const [activePortal, setActivePortal] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)

  const { user } = useAuth()

  const destination = user ? '/dashboard' : '/login'
  const actionLabel = user ? 'Open dashboard' : 'Get started'
  const portal = portals[activePortal]

  return (
    <div className="mf-landing">

      {/* Animated introduction */}
      <div className="mf-intro" aria-hidden="true">
        <div className="mf-intro-logo">
          <Activity size={54} strokeWidth={1.8} />
        </div>
        <strong>MediFlow</strong>
        <span>Healthcare without the wait.</span>
        <div className="mf-intro-progress" />
      </div>

      {/* Navigation */}
      <header className="mf-header">
        <div className="mf-container mf-nav">

          <Link to="/" aria-label="MediFlow home">
            <Brand light />
          </Link>

          <nav className="mf-desktop-nav" aria-label="Main navigation">
            <a href="#features">Features</a>
            <a href="#workspaces">Workspaces</a>
            <a href="#workflow">How it works</a>
            <a href="#quality">Engineering</a>
          </nav>

          <Link className="mf-button mf-button-small" to={destination}>
            {user ? 'Dashboard' : 'Sign in'}
            <ArrowUpRight size={17} />
          </Link>

          <button
            className="mf-menu-toggle"
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>

        </div>

        {menuOpen && (
          <nav className="mf-mobile-nav" aria-label="Mobile navigation">
            {[
              ['Features', '#features'],
              ['Workspaces', '#workspaces'],
              ['How it works', '#workflow'],
              ['Engineering', '#quality'],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
              >
                {label}
                <ChevronRight size={16} />
              </a>
            ))}
          </nav>
        )}
      </header>

      <main>

        {/* Hero */}
        <section className="mf-hero">
          <div className="mf-grid-background" />
          <div className="mf-orb mf-orb-one" />
          <div className="mf-orb mf-orb-two" />

          <div className="mf-container mf-hero-layout">

            <div className="mf-hero-copy">

              <div className="mf-eyebrow mf-reveal">
                <span className="mf-status-dot" />
                CONNECTED HEALTHCARE PLATFORM
              </div>

              <h1 className="mf-reveal mf-delay-one">
                Healthcare
                <br />
                without
                <br />
                <span>the wait.</span>
              </h1>

              <p className="mf-hero-description mf-reveal mf-delay-two">
                A smarter way to manage appointments,
                coordinate consultations and connect
                patients with healthcare teams.
              </p>

              <div className="mf-actions mf-reveal mf-delay-three">
                <Link to={destination} className="mf-button">
                  {actionLabel}
                  <ArrowRight size={20} />
                </Link>

                <a href="#workspaces" className="mf-button-secondary">
                  Explore platform
                </a>
              </div>

              <div className="mf-hero-trust">
                <ShieldCheck size={17} />
                Role-based access
                <span />
                <Zap size={17} />
                Real-time updates
              </div>

            </div>

            {/* Animated illustrative queue */}
            <div className="mf-hero-visual mf-reveal mf-delay-two">

              <div className="mf-visual-label">
                <Activity size={16} />
                WORKFLOW PREVIEW
              </div>

              <div className="mf-preview-card">

                <div className="mf-preview-header">
                  <div>
                    <span>CONSULTATION SESSION</span>
                    <h3>Live patient queue</h3>
                  </div>
                  <div className="mf-live-label">
                    <span className="mf-status-dot" />
                    LIVE
                  </div>
                </div>

                <div className="mf-heartbeat">
                  <svg
                    viewBox="0 0 420 100"
                    role="img"
                    aria-label="Animated heartbeat"
                  >
                    <path
                      className="mf-heartbeat-base"
                      d="M0 50 H90 L110 38 L125 60 L145 50 L165 15 L185 85 L205 5 L225 95 L250 50 H290 L305 35 L320 65 L335 50 H420"
                    />
                    <path
                      className="mf-heartbeat-pulse"
                      d="M0 50 H90 L110 38 L125 60 L145 50 L165 15 L185 85 L205 5 L225 95 L250 50 H290 L305 35 L320 65 L335 50 H420"
                    />
                  </svg>
                </div>

                <div className="mf-preview-stats">
                  <div>
                    <span>Now serving</span>
                    <strong>08</strong>
                  </div>
                  <div>
                    <span>Waiting</span>
                    <strong>04</strong>
                  </div>
                  <div>
                    <span>Completed</span>
                    <strong>07</strong>
                  </div>
                </div>

                <div className="mf-queue-row">
                  <div className="mf-queue-number">08</div>
                  <div>
                    <strong>Consultation</strong>
                    <small>Current patient</small>
                  </div>
                  <span className="mf-queue-active">In progress</span>
                </div>

                <div className="mf-queue-row">
                  <div className="mf-queue-number">09</div>
                  <div>
                    <strong>Next patient</strong>
                    <small>Arrival confirmed</small>
                  </div>
                  <span className="mf-queue-waiting">Waiting</span>
                </div>

                <div className="mf-preview-footer">
                  <CheckCircle2 size={16} />
                  Illustrative workflow · Sample data
                </div>

              </div>

              <div className="mf-floating-card">
                <div className="mf-floating-icon">
                  <CheckCircle2 size={24} />
                </div>
                <div>
                  <strong>Appointment confirmed</strong>
                  <small>You're in the queue</small>
                </div>
              </div>

            </div>

          </div>
        </section>

        {/* Statistics */}
        <section className="mf-stats-section">
          <div className="mf-container mf-stats-grid">
            {[
              ['403', 'Automated tests passed'],
              ['4', 'Dedicated user portals'],
              ['60', 'Previously verified checks'],
              ['Live', 'Real-time queue updates'],
            ].map(([value, label]) => (
              <div key={label} className="mf-stat">
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mf-section">
          <div className="mf-container">

            <div className="mf-section-heading">
              <span className="mf-kicker">BUILT FOR CONNECTED CARE</span>
              <h2>Everything works together.</h2>
              <p>
                A unified platform designed to simplify
                the complete appointment lifecycle.
              </p>
            </div>

            <div className="mf-feature-grid">
              {features.map(({ icon: Icon, title, text }) => (
                <article key={title} className="mf-feature-card">
                  <div className="mf-feature-icon">
                    <Icon size={25} strokeWidth={1.8} />
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>

          </div>
        </section>

        {/* Interactive workspace showcase */}
        <section id="workspaces" className="mf-section mf-workspaces">
          <div className="mf-container">

            <div className="mf-section-heading">
              <span className="mf-kicker">ONE CONNECTED PLATFORM</span>
              <h2>Four roles. One experience.</h2>
              <p>
                Purpose-built workspaces for every
                member of the healthcare journey.
              </p>
            </div>

            <div className="mf-portal-tabs" aria-label="Explore workspaces">
              {portals.map(({ name, icon: Icon }, index) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={activePortal === index}
                  className={activePortal === index ? 'active' : ''}
                  onClick={() => setActivePortal(index)}
                >
                  <Icon size={19} />
                  {name}
                </button>
              ))}
            </div>

            <div className="mf-workspace-card">

              <div className="mf-workspace-copy" key={portal.name}>
                <span className="mf-kicker">{portal.name.toUpperCase()} PORTAL</span>
                <h3>{portal.title}</h3>
                <p>{portal.description}</p>

                {portal.features.map((feature) => (
                  <div key={feature} className="mf-check">
                    <CheckCircle2 size={19} />
                    {feature}
                  </div>
                ))}

                <Link to={destination} className="mf-text-link">
                  Access workspace
                  <ArrowRight size={18} />
                </Link>
              </div>

              <div className="mf-browser">
                <div className="mf-browser-bar">
                  <i /><i /><i />
                  <span>MediFlow / {portal.name}</span>
                </div>
                <img
                  src={portal.image}
                  alt={`${portal.name} workspace screenshot`}
                  loading="lazy"
                />
              </div>

            </div>

          </div>
        </section>

        {/* Patient workflow */}
        <section id="workflow" className="mf-section">
          <div className="mf-container">

            <div className="mf-section-heading">
              <span className="mf-kicker">SIMPLE BY DESIGN</span>
              <h2>From booking to consultation.</h2>
              <p>Four connected steps. One coordinated journey.</p>
            </div>

            <div className="mf-workflow-grid">
              {workflow.map(({ icon: Icon, title, text }, index) => (
                <article className="mf-workflow-card" key={title}>
                  <div className="mf-step-number">0{index + 1}</div>
                  <div className="mf-feature-icon">
                    <Icon size={26} />
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>

          </div>
        </section>

        {/* Engineering */}
        <section id="quality" className="mf-section mf-engineering">
          <div className="mf-container mf-engineering-layout">

            <div>
              <span className="mf-kicker">ENGINEERED FOR RELIABILITY</span>
              <h2>Beautiful outside.<br />Reliable inside.</h2>
              <p>
                MediFlow combines transactional database
                operations, authenticated real-time communication
                and automated quality assurance.
              </p>

              <a
                className="mf-button-secondary"
                href="https://github.com/kupiMZS/mediflow"
                target="_blank"
                rel="noreferrer"
              >
                <CodeXml size={19} />
                Explore source code
                <ArrowUpRight size={17} />
              </a>
            </div>

            <div className="mf-quality-card">

              <div className="mf-quality-heading">
                <Layers size={22} />
                <strong>Verified regression baseline</strong>
              </div>

              {[
                ['Backend automated tests', 285, 'teal'],
                ['Browser automated tests', 118, 'blue'],
                ['Additional checks', 60, 'gold'],
              ].map(([label, count, color]) => (
                <div className="mf-quality-row" key={label}>
                  <div>
                    <span>{label}</span>
                    <strong>{count}</strong>
                  </div>
                  <div className="mf-quality-track">
                    <span
                      className={`mf-bar-${color}`}
                      style={{ width: `${count / 463 * 100}%` }}
                    />
                  </div>
                </div>
              ))}

              <div className="mf-quality-total">
                <strong>463</strong>
                <span>Total documented successful checks</span>
              </div>

              <small>
                403 regression tests + 60 previously verified checks.
                Verified baseline: 29 December 2026.
              </small>

            </div>

          </div>
        </section>

        {/* Technology stack */}
        <section className="mf-stack">
          <div className="mf-container">
            <p>POWERED BY MODERN TECHNOLOGY</p>
            <div>
              {[
                'React', 'Node.js', 'PostgreSQL',
                'Prisma', 'Socket.IO', 'Tailwind CSS',
              ].map((technology) => (
                <strong key={technology}>{technology}</strong>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mf-section">
          <div className="mf-container">
            <div className="mf-final-cta">
              <Activity size={40} />
              <h2>Experience connected healthcare.</h2>
              <p>
                Explore a smarter approach to appointment
                and consultation management.
              </p>
              <Link to={destination} className="mf-button">
                {actionLabel}
                <ArrowRight size={20} />
              </Link>
            </div>
          </div>
        </section>

      </main>

      <footer className="mf-footer">
        <div className="mf-container">
          <Brand light />

          <p>
            Academic software engineering project.
            Fictional demonstration data only.
            Not approved for real clinical use.
          </p>

          <div className="mf-footer-links">
            <a href="https://github.com/kupiMZS/mediflow">
              <CodeXml size={17} /> GitHub
            </a>
            <Link to={destination}>Workspace</Link>
          </div>

          <small>© 2026 MediFlow</small>
        </div>
      </footer>

    </div>
  )
}
