<div align="center">

# MediFlow

<a href="https://mediflow-sandy-eta.vercel.app">
  <img src="docs/assets/mediflow-hero.gif"
       width="100%"
       alt="MediFlow — Healthcare without the wait">
</a>

### Healthcare without the wait.

**Multi-branch appointment booking & real-time patient queue management**

<p>
  <a href="https://mediflow-sandy-eta.vercel.app">
    <img src="docs/assets/button-demo.svg" width="190" alt="Live Demo">
  </a>
  <a href="https://mediflow-6aqj.onrender.com/api/health">
    <img src="docs/assets/button-api.svg" width="190" alt="API Health">
  </a>
  <a href="https://github.com/kupiMZS/mediflow/actions">
    <img src="docs/assets/button-ci.svg" width="190" alt="CI Pipeline">
  </a>
  <a href="#documentation">
    <img src="docs/assets/button-docs.svg" width="190" alt="Documentation">
  </a>
</p>

**403 automated tests passed · 60 additional checks · 4 user roles**

[Overview](#overview) •
[Features](#features) •
[Technology](#technology-stack) •
[Architecture](#system-architecture) •
[Testing](#software-quality-assurance) •
[Setup](#local-development)

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

</div>

### Application Preview

[![MediFlow animated landing page](docs/screenshots/landing-desktop.png)](https://mediflow-sandy-eta.vercel.app)

<p align="center">
  <a href="docs/screenshots/landing-full.png">Full Desktop Preview</a>
  &nbsp;·&nbsp;
  <a href="docs/screenshots/landing-mobile.png">Mobile Preview</a>
  &nbsp;·&nbsp;
  <a href="https://mediflow-sandy-eta.vercel.app">Launch Live Application</a>
</p>

<details>
<summary>View the sign-in interface</summary>

[![MediFlow sign-in page](docs/screenshots/login.webp)](https://mediflow-sandy-eta.vercel.app/login)

</details>

> **Demo access:** Sign in with an assigned demonstration account.
> Public registration is disabled. Use fictional data only.

## Overview


<p align="center">
  <img src="docs/assets/project-highlights.svg"
       width="100%"
       alt="Transactional booking, real-time queues, role-based access and audit logging">
</p>


MediFlow is a full-stack academic software engineering project that connects patients, receptionists, doctors and administrators through a unified appointment and queue management platform.

Traditional appointment workflows can leave patients uncertain about waiting times and staff struggling with overlapping schedules, duplicate bookings and manual queue coordination. MediFlow addresses these problems through transactional booking, real-time queue visibility, role-based workflows and persistent activity records.

> **Academic demonstration only.** All demonstration patient data is fictional. The application is not approved for real clinical use.

![Quality dashboard](docs/assets/mediflow-quality.png)

| Quality indicator | Verified result |
|---|---:|
| Backend automated tests | 285 passed |
| Playwright browser tests | 118 passed |
| Cloud authentication, authorization and WebSocket checks | 52 passed |
| Production bundle checks | 8 passed |
| Total reported successful checks | **463** |

The total combines 403 automated regression tests and 60 previously verified additional checks; it is not a count of 463 independent regression tests.

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

## Features


<table>
<tr>
<td width="50%" align="center">
  <h3>Patient Portal</h3>
  <a href="docs/screenshots/patient.webp">
    <img src="docs/screenshots/patient.webp" width="100%" alt="Patient portal">
  </a>
  <p><strong>Book. Track. Consult.</strong></p>
  Appointment booking, serial tracking and private notifications.
</td>
<td width="50%" align="center">
  <h3>Receptionist Portal</h3>
  <a href="docs/screenshots/receptionist.webp">
    <img src="docs/screenshots/receptionist.webp" width="100%" alt="Receptionist portal">
  </a>
  <p><strong>Register. Check in. Coordinate.</strong></p>
  Branch appointments and patient arrival management.
</td>
</tr>
<tr>
<td width="50%" align="center">
  <h3>Doctor Portal</h3>
  <a href="docs/screenshots/doctor.webp">
    <img src="docs/screenshots/doctor.webp" width="100%" alt="Doctor portal">
  </a>
  <p><strong>Call. Consult. Complete.</strong></p>
  Live consultation queue and patient workflow.
</td>
<td width="50%" align="center">
  <h3>Administrator Portal</h3>
  <a href="docs/screenshots/admin.webp">
    <img src="docs/screenshots/admin.webp" width="100%" alt="Administrator portal">
  </a>
  <p><strong>Configure. Monitor. Audit.</strong></p>
  Session capacity, schedules and administrative activity.
</td>
</tr>
</table>

| Portal | Core responsibilities |
|---|---|
| Patient | Book appointments, track serial and estimated wait, receive private notifications |
| Receptionist | Register patients, manage branch appointments, check in arrivals |
| Doctor | Monitor queue, call next patient, complete consultations |
| Administrator | Configure sessions and capacity, monitor occupancy, inspect audit history |

Select a screenshot to view it at full resolution.

[Patient](#patient-portal) · [Receptionist](#receptionist-portal) · [Doctor](#doctor-portal) · [Administrator](#administrator-portal)

### Patient Portal

<details>
<summary>View patient features</summary>

- Browse available consultation sessions.
- Filter consultations by branch and doctor.
- Book appointments and receive serial numbers.
- View and cancel eligible appointments.
- Track real-time appointment status.
- View current serving serial and queue position.
- View estimated waiting time.
- Automatically recover missed queue updates.
- Receive private real-time appointment notifications.
- View personal notification history.
- Filter read and unread notifications.
- Mark individual or all notifications as read.
- Automatically recover missed notifications.

</details>

### Receptionist Portal

<details>
<summary>View receptionist features</summary>

- Register walk-in patients.
- Search existing patient records.
- Book appointments on behalf of patients.
- Manage appointments within assigned branches.
- Check in arriving patients.
- Mark eligible patients as no-show.
- Monitor live consultation progress.

</details>

### Doctor Portal

<details>
<summary>View doctor features</summary>

- View assigned consultation sessions.
- Monitor checked-in patients.
- Call the next eligible patient.
- Complete active consultations.
- Mark eligible patients as no-show.
- Receive real-time queue updates.

</details>

### Administrator Portal

<details>
<summary>View admin features</summary>

- Create consultation sessions.
- Select doctors and branches.
- Configure appointment capacity.
- Monitor session occupancy.
- Filter consultation schedules.
- Prevent overlapping doctor schedules.
- View administrator-only audit logs.
- Monitor appointment and administrative activity.
- Search and filter audit records.
- View audit statistics and activity details.
- Filter audit records by Bangladesh calendar dates.
- Browse paginated audit history.

</details>

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

## Technology Stack

<table>
<tr>

<td align="center" width="25%">
  <img src="docs/assets/icons/react.svg"
       width="48" height="48" alt="React">
  <br>
  <strong>React</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/vite.svg"
       width="48" height="48" alt="Vite">
  <br>
  <strong>Vite</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/tailwindcss.svg"
       width="48" height="48" alt="Tailwind CSS">
  <br>
  <strong>Tailwind CSS</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/nodedotjs.svg"
       width="48" height="48" alt="Node.js">
  <br>
  <strong>Node.js</strong>
</td>
</tr>
<tr>

<td align="center" width="25%">
  <img src="docs/assets/icons/express.svg"
       width="48" height="48" alt="Express">
  <br>
  <strong>Express</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/postgresql.svg"
       width="48" height="48" alt="PostgreSQL">
  <br>
  <strong>PostgreSQL</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/prisma.svg"
       width="48" height="48" alt="Prisma">
  <br>
  <strong>Prisma</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/socketdotio.svg"
       width="48" height="48" alt="Socket.IO">
  <br>
  <strong>Socket.IO</strong>
</td>
</tr>
<tr>

<td align="center" width="25%">
  <img src="docs/assets/icons/vitest.svg"
       width="48" height="48" alt="Vitest">
  <br>
  <strong>Vitest</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/githubactions.svg"
       width="48" height="48" alt="GitHub Actions">
  <br>
  <strong>GitHub Actions</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/vercel.svg"
       width="48" height="48" alt="Vercel">
  <br>
  <strong>Vercel</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/render.svg"
       width="48" height="48" alt="Render">
  <br>
  <strong>Render</strong>
</td>
</tr>
<tr>

<td align="center" width="25%">
  <img src="docs/assets/icons/git.svg"
       width="48" height="48" alt="Git">
  <br>
  <strong>Git</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/eslint.svg"
       width="48" height="48" alt="ESLint">
  <br>
  <strong>ESLint</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/neon.svg"
       width="48" height="48" alt="Neon">
  <br>
  <strong>Neon</strong>
</td>

<td align="center" width="25%">
  <img src="docs/assets/icons/zod.svg"
       width="48" height="48" alt="Zod">
  <br>
  <strong>Zod</strong>
</td>
</tr>
</table>


| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS |
| UI icons | Lucide React |
| Routing | React Router |
| HTTP client | Axios |
| Backend | Node.js 22, Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, bcrypt |
| Validation | Zod |
| Real-time communication | Socket.IO |
| Backend testing | Vitest, Supertest |
| Browser testing | Playwright |
| Code quality | ESLint |
| Version control | Git, GitHub |
| CI/CD | GitHub Actions, Render, Vercel |
| Cloud database | Neon PostgreSQL |

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

## System Architecture

Express and Socket.IO share one HTTP server on Render. The API checks permissions before a change, and Socket.IO delivers updates to authorized rooms after the transaction commits.

```mermaid
flowchart TD
    P[Patient] --> UI
    R[Receptionist] --> UI
    D[Doctor] --> UI
    A[Administrator] --> UI

    UI[React frontend - Vercel]
    UI -->|HTTPS| API[Express REST API]
    UI <-->|Live events| WS[Socket.IO]

    API --> AUTH[Authentication and authorization]
    AUTH --> S[Application services]
    S --> ORM[Prisma ORM]
    ORM --> DB[(Neon PostgreSQL)]

    S -->|After commit| WS

    classDef teal fill:#ccfbf1,stroke:#0d9488,color:#134e4a,stroke-width:2px;
    classDef blue fill:#dbeafe,stroke:#2563eb,color:#1e3a8a,stroke-width:2px;
    classDef gold fill:#fef3c7,stroke:#d97706,color:#78350f,stroke-width:2px;
    classDef red fill:#fee2e2,stroke:#dc2626,color:#7f1d1d,stroke-width:2px;

    class P,R,D,A,UI teal;
    class API,AUTH,S,WS blue;
    class ORM,DB gold;
```

## Appointment Lifecycle

```mermaid
flowchart TD
    B([Booked]) -->|Check in| I[Checked in]
    I -->|Call next| A[In consultation]
    A -->|Finish| F([Completed])

    B -->|Cancel| C([Cancelled])
    B -->|Absent| N([No-show])
    I -->|Absent| N

    classDef teal fill:#ccfbf1,stroke:#0d9488,color:#134e4a,stroke-width:2px;
    classDef blue fill:#dbeafe,stroke:#2563eb,color:#1e3a8a,stroke-width:2px;
    classDef gold fill:#fef3c7,stroke:#d97706,color:#78350f,stroke-width:2px;
    classDef red fill:#fee2e2,stroke:#dc2626,color:#7f1d1d,stroke-width:2px;

    class B,I,A teal;
    class F blue;
    class C,N red;
```

The server validates appointment state transitions
and verifies the user's authorization before
committing changes to the database.

## Real-Time Queue Workflow

When a doctor selects **Call Next**, the patient sees a new queue position only after the database confirms the change.

```mermaid
sequenceDiagram
    autonumber
    participant D as Doctor
    participant A as REST API
    participant DB as PostgreSQL
    participant W as Socket.IO
    participant P as Patient

    D->>A: Call next
    A->>DB: Validate and start consultation
    DB-->>A: Transaction committed
    A->>W: Publish queue change
    W-->>D: Queue updated
    W-->>P: Queue updated
    P->>A: Fetch current queue
    A-->>P: Updated position
```

Socket.IO events contain minimal session update
information. Authorized clients retrieve current
appointment information through the REST API.

Clients automatically refresh their queue data
following reconnection.

## Notifications and Audit Logging

MediFlow creates persistent audit records and, where
applicable, private patient notifications within
database transactions.

Administrative operations are also audited when a
consultation session or patient is created.

```mermaid
flowchart TD
    A([Begin transaction])
    A --> B[Save business change]
    B --> C[Save audit record]
    C --> D{Notify patient?}
    D -->|Yes| E[Save private notification]
    D -->|No| F[Commit transaction]
    E --> F
    F --> G([Publish live updates])

    classDef teal fill:#ccfbf1,stroke:#0d9488,color:#134e4a,stroke-width:2px;
    classDef blue fill:#dbeafe,stroke:#2563eb,color:#1e3a8a,stroke-width:2px;
    classDef gold fill:#fef3c7,stroke:#d97706,color:#78350f,stroke-width:2px;
    classDef red fill:#fee2e2,stroke:#dc2626,color:#7f1d1d,stroke-width:2px;

    class A,B,C,E blue;
    class D gold;
    class F,G teal;
```

If any write fails, the transaction rolls back and no live update goes out.

### Supported Audit Events

| Action | Description |
|---|---|
| APPOINTMENT_BOOKED | Appointment created |
| APPOINTMENT_CANCELLED | Appointment cancelled |
| PATIENT_CHECKED_IN | Patient arrival recorded |
| PATIENT_CALLED | Consultation started |
| CONSULTATION_COMPLETED | Consultation completed |
| APPOINTMENT_NO_SHOW | Patient marked as no-show |
| SESSION_CREATED | Administrator created a session |
| PATIENT_REGISTERED | Authorized staff registered a patient |

Administrative audit details exclude patient names,
phone numbers, dates of birth and credentials.

Private notification signals trigger authenticated
retrieval of personal notification information.

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

## Technical Highlights

### Transactional Consistency

- PostgreSQL row-level locking.
- Concurrency-safe appointment booking.
- Duplicate appointment prevention.
- Unique appointment serial numbers per session.
- Session capacity enforcement.
- Doctor schedule overlap prevention.
- Transactional appointment state transitions.
- Maximum one active consultation per session.
- Transactional audit and notification persistence.
- Rollback following audit or notification failure.
- Duplicate lifecycle activity prevention.

### Real-Time Reliability

- Authenticated Socket.IO connections.
- Authorized consultation session rooms.
- Room-level event isolation.
- Privacy-safe event payloads.
- Automatic reconnection and data recovery.
- Manual refresh fallback.
- Graceful server shutdown.
- Queue updates following successful database commits.
- Private authenticated notification delivery.
- Missed notification recovery after reconnection.

### Security

- Password hashing using bcrypt.
- JWT authentication.
- Role-based access control.
- Branch-level authorization.
- Server-side input validation.
- Login rate limiting.
- HTTP security headers.
- Socket authentication and authorization.
- JWT expiration enforcement.
- Database integrity constraints.
- Notification ownership enforcement.
- Administrator-only audit log access.
- Privacy-safe administrative audit records.

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

## Cloud deployment and CI/CD

| Component | Platform | Status / link |
|---|---|---|
| Frontend | Vercel | [Live website](https://mediflow-sandy-eta.vercel.app) |
| REST API and Socket.IO | Render | [API](https://mediflow-6aqj.onrender.com) |
| Database | Neon PostgreSQL | Migrated and initialized with fictional data |
| Continuous integration | GitHub Actions | [Workflow runs](https://github.com/kupiMZS/mediflow/actions) |
| Health endpoint | Render | [API health](https://mediflow-6aqj.onrender.com/api/health) |

```mermaid
flowchart TD
    A[Feature branch] --> B[Pull request]
    B --> C{CI checks}
    C -->|Fail| D[Fix and retry]
    D --> B
    C -->|Pass| E[Merge to main]

    E --> F[Main branch CI]
    E -.-> G[Vercel frontend]
    E -.-> H[Render backend]
    H --> I[(Neon PostgreSQL)]

    classDef teal fill:#ccfbf1,stroke:#0d9488,color:#134e4a,stroke-width:2px;
    classDef blue fill:#dbeafe,stroke:#2563eb,color:#1e3a8a,stroke-width:2px;
    classDef gold fill:#fef3c7,stroke:#d97706,color:#78350f,stroke-width:2px;
    classDef red fill:#fee2e2,stroke:#dc2626,color:#7f1d1d,stroke-width:2px;

    class A,B,E blue;
    class C,F gold;
    class D red;
    class G,H,I teal;
```

The deployment paths below main show the intended automation. [Main branch CI passed](https://github.com/kupiMZS/mediflow/actions/runs/52489264177). Automatic deployment still needs end-to-end verification.

The CI workflow installs locked dependencies, audits packages, generates Prisma Client, validates the schema, migrates and seeds isolated PostgreSQL databases, runs backend tests, verifies graceful shutdown, lints and builds the frontend, and executes Chromium browser tests. Playwright reports and production build artifacts are retained by GitHub Actions.

[Verified feature-branch CI run](https://github.com/kupiMZS/mediflow/actions/runs/52487185157) · [Pull request #1](https://github.com/kupiMZS/mediflow/pull/1)

## Project Structure

```text
mediflow/
├── .github/workflows/ci.yml
├── backend/
│   ├── prisma/
│   ├── scripts/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   ├── sockets/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   └── package.json
├── frontend/
│   ├── e2e/
│   ├── public/
│   ├── src/
│   ├── playwright.config.js
│   └── package.json
├── sqa/
├── ERD.md
├── docs/
│   ├── assets/
│   ├── screenshots/
│   └── PHASE-2.md
└── README.md
```

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

## Local Development

### Prerequisites

- Git
- Node.js 22
- npm
- PostgreSQL

### 1. Clone Repository

```bash
git clone https://github.com/kupiMZS/mediflow.git
cd mediflow
```

### 2. Backend Setup

```bash
cd backend
npm ci
```

Copy the environment template and configure local PostgreSQL credentials before initializing the database.

```bash
cp .env.example .env
```

Create separate local PostgreSQL databases named `mediflow`, `mediflow_test` and `mediflow_shadow`. Set the URLs in `.env` to your own local PostgreSQL role and password. Generate a private JWT secret with `openssl rand -hex 64`.

The required configuration includes:

- DATABASE_URL
- TEST_DATABASE_URL (local database named `mediflow_test`)
- SHADOW_DATABASE_URL (local shadow database for migrations)
- JWT_SECRET
- PORT
- FRONTEND_URL

Refer to `backend/src/config/env.js` and the
database configuration for environment requirements.

Use separate development and testing databases.
Never use production data for automated tests.

Generate the Prisma client, apply database
migrations and populate development demo data:

```bash
npm run db:generate
npm run db:migrate
npm run seed
npm run dev
```

### 3. Frontend Setup

Open a separate terminal from the repository root.

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

### Local URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| REST API | http://localhost:5000/api |
| Backend health | http://localhost:5000/api/health |
| Socket.IO server | http://localhost:5000 |

The frontend environment uses `VITE_API_URL=http://localhost:5000/api` and optionally `VITE_SOCKET_URL=http://localhost:5000`. Keep `NODE_ENV=development` and `TRUST_PROXY_HOPS=0` for local development. Never point development seeding or automated tests at Neon.

For a local demonstration, use the development-only quick-login options on the login screen. Production demo passwords are generated separately and must not be published.

## Automated Testing

MediFlow uses isolated integration and browser
testing environments.

### Backend Tests

From the repository root:

```bash
cd backend

npm run test:db:migrate
npm run test:db:seed

npm test
npm run test:shutdown
```

The isolated PostgreSQL database must be configured
through TEST_DATABASE_URL.

### Browser Tests

From the repository root:

```bash
cd frontend

npx playwright install chromium

npm run test:e2e
```

Playwright automatically starts dedicated
backend and frontend testing servers.

| Component | Development | Testing |
|---|---|---|
| Frontend port | 5173 | 5174 |
| Backend port | 5000 | 5001 |
| Database | mediflow | mediflow_test |

Run backend and browser suites sequentially
because they share the isolated test database.

### Real-Time Reliability Tests

```bash
cd frontend

npx playwright test \
  e2e/live-lifecycle.spec.js \
  --repeat-each=3 \
  --workers=1
```

### Code Quality and Production Build

```bash
cd frontend

npm run lint
npm run build
```

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

## Software Quality Assurance

### Automated regression baseline

Verification date: 29 December 2026. The detailed timings below are from the Phase 4 baseline; subsequent Phase 5 CI runs also passed.

| Test Category | Passed | Failed |
|---|---:|---:|
| Authentication integration | 13 | 0 |
| Appointment booking integration | 32 | 0 |
| Queue state transition rules | 29 | 0 |
| Queue integration | 91 | 0 |
| Socket.IO integration | 38 | 0 |
| Activity service unit tests | 11 | 0 |
| Transactional activity integration | 12 | 0 |
| Notification API integration | 21 | 0 |
| Notification Socket.IO integration | 7 | 0 |
| Audit API integration | 31 | 0 |
| Playwright browser tests | 111 | 0 |
| **Total automated tests** | **396** | **0** |

Observed automated test pass rate: 100%.

| Additional Quality Check | Result |
|---|---|
| Backend regression duration | 23.13 seconds |
| Browser regression duration | 2.2 minutes |
| ESLint | Passed |
| Production build | Passed |
| Production build duration | 394 milliseconds |
| Graceful shutdown | Passed |
| Recorded shutdown duration | 15 milliseconds |

Repeated reliability runs and the graceful shutdown
script are counted separately from unique automated tests.

### Additional local and integration verification

| Verification | Result |
|---|---|
| Concurrent last-slot booking | Passed |
| Duplicate booking prevention | Passed |
| Concurrent check-in and cancellation | Passed |
| Concurrent Call Next protection | Passed |
| Complete consultation lifecycle | Passed |
| Unauthorized real-time subscriptions | Rejected |
| Three-user live consultation | Passed |
| Automatic reconnection | Passed |
| Missed queue update recovery | Passed |
| Repeated lifecycle executions | 6/6 passed |
| Temporary lifecycle fixture cleanup | Passed |
| Responsive layout checks | Passed |
| Transactional audit rollback | Passed |
| Transactional notification rollback | Passed |
| Private notification delivery | Passed |
| Missed notification recovery | Passed |
| Administrative audit persistence | Passed |
| Audit dashboard browser tests | 21/21 passed |
| ESLint | Passed |
| Production build | Passed |

Repeated executions are not counted as additional
unique automated tests.

### Testing Scope

Browser tests currently use Chromium.

The live consultation lifecycle test creates
the initial appointment using the real REST API,
then uses authenticated browser interfaces and
real-time connections to verify the consultation.

Database-backed browser tests verify private notification
delivery, reconnection recovery and administrator visibility
of real audit records.

Controlled API responses are used where appropriate
to verify frontend behavior.

Cross-browser compatibility and internet-scale
load testing have not been established.

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

## Documentation

### API and Engineering Documentation

- [Interactive API Documentation](https://mediflow-6aqj.onrender.com/api/docs/) (pending deployment)
- [API Guide](docs/API-GUIDE.md)
- [Engineering Decisions](docs/ENGINEERING-DECISIONS.md)
- [Business Assumptions and Limitations](docs/BUSINESS-ASSUMPTIONS-LIMITATIONS.md)

### Database and Architecture

- [Database ERD](ERD.md)
- [Appointment Booking Architecture](docs/PHASE-2.md)

### Software Quality Assurance

- [Test Cases](sqa/test-cases.md)
- [Phase 1 Test Evidence](sqa/phase-1-test-results.txt)
- [Booking Integration Report](sqa/phase-2-integration-test-results.md)
- [Booking Concurrency Evidence](sqa/phase-2-concurrency-results.txt)
- [Administrator Portal Report](sqa/phase-2-admin-test-results.md)
- [Receptionist Portal Report](sqa/phase-2-receptionist-test-results.md)
- [Real-Time Backend Report](sqa/phase-3-realtime-test-results.md)
- [Doctor Portal Report](sqa/phase-3-doctor-portal-test-results.md)
- [Receptionist Queue Report](sqa/phase-3-reception-queue-test-results.md)
- [Patient Queue Report](sqa/phase-3-patient-queue-test-results.md)
- [Frontend Real-Time Report](sqa/phase-3-frontend-realtime-test-results.md)
- [Live Lifecycle Test Report](sqa/phase-3-live-lifecycle-test-results.md)
- [Phase 4 Final SQA Report](sqa/phase-4-final-test-report.md)
- [Final Backend Test Evidence](sqa/phase-4-final-backend-results.txt)
- [Final Browser Test Evidence](sqa/phase-4-final-frontend-results.txt)
- [Final Audit Browser Evidence](sqa/phase-4-final-audit-browser-results.txt)
- [Dependency Security Review](sqa/dependency-security-review.md)
- [Phase 5 Security Remediation](sqa/phase-5-security-remediation.md)
- [Cloud Database Verification](sqa/phase-5-cloud-database-verification.md)
- [Cloud Backend and Frontend Readiness](sqa/phase-5-cloud-backend-verification.md)

## Cloud verification and security

| Cloud check | Passed |
|---|---:|
| Authentication across six demo accounts | 6 |
| Authorization, identity and audit access | 31 |
| WebSocket authentication, transport and origin checks | 15 |
| Production frontend bundle checks | 8 |
| **Total** | **60** |

Production database initialization uses a separate guarded, transactional seed script and randomly generated demo passwords. Production builds exclude the development quick-login interface and its hardcoded demo passwords. Environment files and raw CI evidence are excluded from the repository. The latest dependency audits reported zero known vulnerabilities; this does not establish the absence of all security flaws.

<img src="docs/assets/section-divider.svg" width="100%" alt="Section divider">

## Development roadmap


<p align="center">
  <img src="docs/assets/development-roadmap.svg"
       width="100%" alt="Six-phase MediFlow development roadmap">
</p>


- [x] Phase 1 — Foundation and authentication
- [x] Phase 2 — Concurrency-safe appointment booking
- [x] Phase 3 — Real-time queue management
- [x] Phase 4 — Notifications and audit logging
- [ ] Phase 5 — DevOps and cloud deployment (CI, Neon and Render verified; Vercel live, final integration checks pending)
- [ ] Phase 6 — Final SQA, UI polishing and submission

## Known limitations

- Waiting times are estimates, not guarantees.
- The Vercel login preflight passed. Reverse proxy trust and login rate limits still need verification.
- Full cloud browser lifecycle and continuous deployment verification remain outstanding.
- Browser testing currently focuses on Chromium; internet-scale load testing and cross-browser compatibility have not been established.
- Free cloud services may experience cold starts and resource limitations.
- No clinical compliance certification is claimed.

## Privacy and data protection

Never commit database credentials, JWT signing secrets or production demonstration passwords. Use fictional data only. MediFlow is an academic project and is not approved for real clinical use.

---

<div align="center">

**MediFlow — Healthcare without the wait.**

Built to demonstrate full-stack software engineering, transactional consistency, real-time communication and automated quality assurance.

</div>
