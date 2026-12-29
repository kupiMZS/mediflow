# MediFlow

### Healthcare without the wait.

![Version](https://img.shields.io/badge/version-0.4.0-blue)
![Node.js](https://img.shields.io/badge/Node.js-22-339933)
![React](https://img.shields.io/badge/React-19-61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1)
![Tests](https://img.shields.io/badge/Automated%20Tests-396%20Passed-brightgreen)
![Status](https://img.shields.io/badge/Status-In%20Development-orange)

MediFlow is a multi-branch healthcare appointment
and real-time patient queue management system with
persistent notifications and administrator audit logging.

It is designed to reduce unnecessary waiting,
prevent appointment overbooking, improve patient
visibility and streamline healthcare operations.

> Academic software engineering project.
> All demonstration patient data is fictional.

## Project Objectives

- Simplify healthcare appointment booking.
- Prevent appointment overbooking.
- Provide real-time queue visibility.
- Reduce unnecessary patient waiting.
- Support multiple healthcare branches.
- Enforce secure role-based authorization.
- Improve operational accountability.

## Implemented Features

### Patient Portal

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

### Receptionist Portal

- Register walk-in patients.
- Search existing patient records.
- Book appointments on behalf of patients.
- Manage appointments within assigned branches.
- Check in arriving patients.
- Mark eligible patients as no-show.
- Monitor live consultation progress.

### Doctor Portal

- View assigned consultation sessions.
- Monitor checked-in patients.
- Call the next eligible patient.
- Complete active consultations.
- Mark eligible patients as no-show.
- Receive real-time queue updates.

### Administrator Portal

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

## System Architecture

```mermaid
flowchart TD
    P[Patient Portal]
    R[Receptionist Portal]
    D[Doctor Portal]
    A[Administrator Portal]

    P --> UI[React Frontend]
    R --> UI
    D --> UI
    A --> UI

    UI --> API[Express REST API]
    UI <-->|Socket.IO| WS[Real-Time Server]

    API --> AUTH[Authentication and Authorization]
    AUTH --> VALIDATION[Input Validation]
    VALIDATION --> SERVICE[Application Services]

    SERVICE --> ORM[Prisma ORM]
    SERVICE --> ACTIVITY[Transactional Activity Service]
    ACTIVITY --> ORM
    ORM --> DB[(PostgreSQL)]

    SERVICE -->|Committed queue changes| WS
    WS --> ACCESS[Authorized Session Rooms]
    ACCESS -->|Queue update signals| UI
    WS --> PRIVATE[Private User Rooms]
    PRIVATE -->|Notification update signals| UI
```

## Appointment Lifecycle

```mermaid
stateDiagram-v2
    [*] --> BOOKED

    BOOKED --> CHECKED_IN: Receptionist check-in
    BOOKED --> CANCELLED: Authorized cancellation
    BOOKED --> NO_SHOW: Receptionist

    CHECKED_IN --> IN_CONSULTATION: Doctor Call Next
    CHECKED_IN --> NO_SHOW: Doctor or Receptionist

    IN_CONSULTATION --> COMPLETED: Doctor completes

    COMPLETED --> [*]
    CANCELLED --> [*]
    NO_SHOW --> [*]
```

The server validates appointment state transitions
and verifies the user's authorization before
committing changes to the database.

## Real-Time Queue Workflow

```mermaid
sequenceDiagram
    participant P as Patient
    participant R as Receptionist
    participant D as Doctor
    participant S as MediFlow Server
    participant DB as PostgreSQL

    P->>S: Book appointment
    S->>DB: Transactional booking
    DB-->>S: Booking committed
    S-->>P: Appointment serial

    R->>S: Check in patient
    S->>DB: Update appointment
    DB-->>S: Commit successful
    S-->>P: Queue updated
    S-->>D: Queue updated

    D->>S: Call Next
    S->>DB: Start consultation
    DB-->>S: Commit successful
    S-->>P: Queue updated
    S-->>R: Queue updated

    D->>S: Complete consultation
    S->>DB: Complete appointment
    DB-->>S: Commit successful
    S-->>P: Queue updated
    S-->>R: Queue updated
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
    A[Authorized Operation] --> B[Database Transaction]
    B --> C[Create or Update Business Record]
    C --> D[Create Audit Record]
    D --> E[Create Notification if Applicable]
    E --> F{Transaction Successful}
    F -->|Yes| G[Commit]
    F -->|No| H[Rollback]
    G --> I[Real-Time Update if Applicable]
```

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

## Project Structure

```text
mediflow/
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
├── PHASE-2.md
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

Configure the backend environment before
initializing the database.

The required configuration includes:

- DATABASE_URL
- TEST_DATABASE_URL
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
npm run dev
```

### Local URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| REST API | http://localhost:5000/api |
| Backend health | http://localhost:5000/api/health |
| Socket.IO server | http://localhost:5000 |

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

### Latest Verified Results

Verification date: 29 December 2026.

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

### Additional Verification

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
- [Appointment Booking Architecture](PHASE-2.md)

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

## Development Roadmap

- [x] Phase 1: Foundation and authentication
- [x] Phase 2: Concurrency-safe appointment booking
- [x] Phase 3: Real-time queue management
- [x] Phase 4: Notifications and audit logging
- [ ] Phase 5: DevOps and cloud deployment
- [ ] Phase 6: Final SQA, UI polishing and submission

## Known Limitations

- Waiting times are estimates, not guarantees.
- Cloud deployment and CI/CD are pending.
- Browser testing currently focuses on Chromium.
- Dependency audit findings remain under review.

See the [Dependency Security Review](sqa/dependency-security-review.md)
for documented vulnerabilities and remediation status.

## Privacy and Data Protection

Environment files, database credentials and
JWT secrets must not be committed to Git.

Demo accounts and fictional patient records
are provided for development and testing only.

MediFlow is an academic software engineering
project and is not approved for real clinical use.

---

**MediFlow - Healthcare without the wait.**
