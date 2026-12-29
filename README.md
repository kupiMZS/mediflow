# MediFlow

### Healthcare without the wait.

MediFlow is a multi-branch healthcare appointment
and patient queue management system designed to
reduce waiting times and improve clinical operations.

## Project Objectives

- Simplify healthcare appointment booking.
- Prevent appointment overbooking.
- Reduce unnecessary patient waiting times.
- Provide real-time queue visibility.
- Support multiple healthcare branches.
- Ensure secure role-based access.
- Maintain operational accountability.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, bcrypt |
| Validation | Zod |
| Real-time communication | Socket.IO (planned) |
| Testing | Vitest, Supertest |
| Version control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Express REST API]
    B --> C[Authentication and Authorization]
    C --> D[Application Modules]
    D --> E[Prisma ORM]
    E --> F[(PostgreSQL Database)]
```

## User Roles

| Role | Responsibilities |
|---|---|
| Patient | Appointment booking and queue tracking |
| Receptionist | Patient registration and check-in |
| Doctor | Consultation and queue management |
| Admin | System and branch administration |

## Implemented Features

- Secure JWT authentication
- Password hashing
- Role-based access control
- Input validation
- Login rate limiting
- Responsive login interface
- Role-based dashboard foundation
- PostgreSQL relational database
- Database integrity constraints
- Automated integration testing

## Planned Features

- Patient registration and search
- Doctor session management
- Transactional appointment booking
- Concurrent booking protection
- Real-time patient queue
- Notifications
- Audit logging
- Cloud deployment

## Project Structure

    mediflow/
    ├── backend/
    │   ├── prisma/
    │   ├── scripts/
    │   ├── src/
    │   └── tests/
    ├── frontend/
    │   ├── public/
    │   └── src/
    ├── sqa/
    ├── ERD.md
    └── README.md

## Local Development

### Prerequisites

- Node.js
- npm
- PostgreSQL
- Git

### Backend

    cd backend
    npm install
    npx prisma generate
    npm run dev

Configure the backend environment variables and
initialize PostgreSQL before startup.

### Frontend

    cd frontend
    npm install
    npm run dev

## Local URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5000 |
| API Health | http://localhost:5000/api/health |

## Automated Testing

Configure TEST_DATABASE_URL for the isolated
test database before running:

    cd backend
    npm run test:db:migrate
    npm run test:db:seed
    npm test

## Production Build

    cd frontend
    npm run build
    npm run lint

## Software Quality Assurance

| Metric | Result |
|---|---|
| Automated tests | 13 |
| Passed | 13 |
| Failed | 0 |
| Pass rate | 100% |
| Database integrity mechanisms | 5 verified |
| Production build | Passed |
| ESLint | Passed |

Detailed test cases and execution evidence are
available in the sqa directory.

## Database Design

See [ERD.md](ERD.md) for the detailed entity
relationship diagram and database integrity rules.

## Development Roadmap

- [x] Phase 1: Foundation and authentication
- [ ] Phase 2: Concurrency-safe appointment booking
- [ ] Phase 3: Real-time queue management
- [ ] Phase 4: Notifications and audit logging
- [ ] Phase 5: Cloud deployment
- [ ] Phase 6: SQA and UI polishing
- [ ] Phase 7: Final documentation and submission

## Security

Environment files and database credentials must
not be committed to version control.

Demo accounts are intended for development and
testing only.

## Project Status

Under active development as an academic
software engineering project.

<!-- MEDIFLOW_PHASE_2 -->

## Appointment Booking System

MediFlow supports multi-branch healthcare appointment
booking with transactional capacity enforcement.

### Implemented Portals

| Role | Available Features |
|---|---|
| Patient | Browse sessions, book, view and cancel appointments |
| Receptionist | Register patients, search records, manage branch appointments |
| Administrator | Create sessions, filter schedules, monitor capacity |
| Doctor | Authentication and authorized session access |

### Technical Highlights

- PostgreSQL row-level locking
- Concurrency-safe appointment booking
- Duplicate booking prevention
- Unique appointment serial numbers
- Doctor schedule overlap prevention
- Branch-level authorization
- Responsive role-based interfaces

### Automated Testing

| Category | Tests Passed |
|---|---:|
| Backend authentication | 13 |
| Backend integration | 25 |
| Playwright browser tests | 30 |
| Total | 68 |

Backend tests (from repository root):

```bash
cd backend
npm run test:db:migrate
npm run test:db:seed
npm test
```

Browser tests (from repository root):

```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

The browser suite automatically starts isolated backend
and frontend servers on ports 5001 and 5174.

Run backend and browser test suites sequentially
because they share the isolated test database.

### Additional Documentation

- [Database ERD](ERD.md)
- [Phase 2 Architecture and Features](PHASE-2.md)
- [Integration Test Report](sqa/phase-2-integration-test-results.md)
- [Concurrency Test Evidence](sqa/phase-2-concurrency-results.txt)
- [Admin Portal Test Report](sqa/phase-2-admin-test-results.md)
- [Receptionist Portal Test Report](sqa/phase-2-receptionist-test-results.md)
