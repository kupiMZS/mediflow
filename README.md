<div align="center">

# MediFlow

[![MediFlow](docs/assets/mediflow-hero.gif)](https://mediflow-sandy-eta.vercel.app)

**Multi-branch appointment booking & real-time patient queue management**

[![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![CI](https://github.com/kupiMZS/mediflow/actions/workflows/ci.yml/badge.svg)](https://github.com/kupiMZS/mediflow/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/Automated_tests-396_passed-198754)
![Audit](https://img.shields.io/badge/npm_audit-0_reported_vulnerabilities-198754)


[![Live Demo](https://img.shields.io/badge/LIVE%20DEMO-Open%20MediFlow-008f88?style=for-the-badge&logo=vercel&logoColor=white)](https://mediflow-sandy-eta.vercel.app)
[![API Health](https://img.shields.io/badge/API-Health%20Check-0F172A?style=for-the-badge&logo=render&logoColor=white)](https://mediflow-6aqj.onrender.com/api/health)

[**Open live demo**](https://mediflow-sandy-eta.vercel.app) · [Screenshots](#features) · [Architecture](#system-architecture) · [Getting started](#local-development) · [Testing](#software-quality-assurance) · [Deployment](#cloud-deployment-and-cicd)

</div>

[![MediFlow sign-in page with email and password fields](docs/screenshots/login.webp)](https://mediflow-sandy-eta.vercel.app)

**Demo access** · Sign in with an assigned demo account. Public registration is disabled. Use fictional data only.

## Overview

MediFlow is a full-stack academic software engineering project that connects patients, receptionists, doctors and administrators through a unified appointment and queue management platform.

Traditional appointment workflows can leave patients uncertain about waiting times and staff struggling with overlapping schedules, duplicate bookings and manual queue coordination. MediFlow addresses these problems through transactional booking, real-time queue visibility, role-based workflows and persistent activity records.

> **Academic demonstration only.** All demonstration patient data is fictional. The application is not approved for real clinical use.

![Quality dashboard](docs/assets/mediflow-quality.png)

| Quality indicator | Verified result |
|---|---:|
| Backend automated tests | 285 passed |
| Playwright browser tests | 111 passed |
| Cloud authentication, authorization and WebSocket checks | 52 passed |
| Production bundle checks | 8 passed |
| Total reported successful checks | **456** |

The total combines 396 automated regression tests and 60 additional checks; it is not a count of 456 independent regression tests.

## Features


| Patient workspace | Receptionist workspace |
|:---:|:---:|
| [![Patient](docs/screenshots/patient.webp)](docs/screenshots/patient.webp) | [![Receptionist](docs/screenshots/receptionist.webp)](docs/screenshots/receptionist.webp) |
| Appointment booking and live queue | Patient registration and check-in |

| Doctor workspace | Administrator workspace |
|:---:|:---:|
| [![Doctor](docs/screenshots/doctor.webp)](docs/screenshots/doctor.webp) | [![Administrator](docs/screenshots/admin.webp)](docs/screenshots/admin.webp) |
| Real-time consultation management | Sessions, capacity and audit logs |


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

## Technology Stack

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

## System Architecture

Express and Socket.IO share one HTTP server on Render. The API checks permissions before a change, and Socket.IO delivers updates to authorized rooms after the transaction commits.

```mermaid
flowchart TD
    UI[React on Vercel] -->|HTTPS| API[Express API]
    UI <-->|Live events| WS[Socket.IO]
    API --> S[Application services]
    S --> ORM[Prisma]
    ORM --> DB[(Neon PostgreSQL)]
    S -->|After commit| WS

    classDef teal fill:#d9f8f2,stroke:#0d9488,color:#073d3d,stroke-width:2px;
    classDef blue fill:#e0eeff,stroke:#4086cc,color:#153a70,stroke-width:2px;
    classDef gold fill:#fef3c7,stroke:#b7791f,color:#653b07,stroke-width:2px;
    classDef red fill:#fee2e2,stroke:#dc2626,color:#7f1d1d,stroke-width:2px;

    class UI teal;
    class API,WS,S blue;
    class ORM,DB gold;

```

## Appointment Lifecycle

```mermaid
flowchart TD
    B[Booked] -->|Check in| I[Checked in]
    B -->|Cancel| C[Cancelled]
    B --> N[No-show]
    I --> N
    I -->|Call next| A[In consultation]
    A -->|Finish| F[Completed]

    classDef teal fill:#d9f8f2,stroke:#0d9488,color:#073d3d,stroke-width:2px;
    classDef blue fill:#e0eeff,stroke:#4086cc,color:#153a70,stroke-width:2px;
    classDef gold fill:#fef3c7,stroke:#b7791f,color:#653b07,stroke-width:2px;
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
    participant D as Doctor
    participant S as API
    participant DB as Database
    participant P as Patient
    D->>S: Call next
    S->>DB: Start consultation
    DB-->>S: Committed
    S-->>D: Queue changed
    S-->>P: Queue changed
    P->>S: Fetch position
    S-->>P: Current position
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
    A[Begin transaction] --> B[Save change and audit entry]
    B --> C{Notify patient?}
    C -->|Yes| D[Save notification]
    C -->|No| E[Commit]
    D --> E
    E --> F[Send applicable live updates]

    classDef teal fill:#d9f8f2,stroke:#0d9488,color:#073d3d,stroke-width:2px;
    classDef blue fill:#e0eeff,stroke:#4086cc,color:#153a70,stroke-width:2px;
    classDef gold fill:#fef3c7,stroke:#b7791f,color:#653b07,stroke-width:2px;
    classDef red fill:#fee2e2,stroke:#dc2626,color:#7f1d1d,stroke-width:2px;

    class A,B,D blue;
    class C gold;
    class E,F teal;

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
    B --> C{CI passed?}
    C -->|No| D[Revise changes]
    C -->|Yes| E[Merge to main]
    E --> F[Main branch CI]
    F -->|Pass| G[Vercel frontend]
    F -->|Pass| H[Render API]

    classDef teal fill:#d9f8f2,stroke:#0d9488,color:#073d3d,stroke-width:2px;
    classDef blue fill:#e0eeff,stroke:#4086cc,color:#153a70,stroke-width:2px;
    classDef gold fill:#fef3c7,stroke:#b7791f,color:#653b07,stroke-width:2px;
    classDef red fill:#fee2e2,stroke:#dc2626,color:#7f1d1d,stroke-width:2px;

    class A,B,E blue;
    class C,F gold;
    class D red;
    class G,H teal;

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
│   └── PHASE-2.md
└── README.md
```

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

## Documentation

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

## Development roadmap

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
