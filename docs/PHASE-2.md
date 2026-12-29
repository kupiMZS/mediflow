# MediFlow — Phase 2: Appointment Booking System

## Overview

Phase 2 implements a multi-branch healthcare appointment
booking system with role-based interfaces, transactional
booking, capacity enforcement and automated testing.

## Implemented Features

### Patient Portal

- Browse consultation sessions
- Filter sessions by branch and doctor
- Book appointments
- Receive unique appointment serial numbers
- View personal appointments
- Cancel eligible appointments
- View available appointment capacity

### Receptionist Portal

- Register walk-in patients
- Search existing patient records
- Book appointments on behalf of patients
- View appointments within assigned branches
- Filter appointment records
- Cancel eligible appointments

### Administrator Portal

- View consultation sessions
- Create consultation schedules
- Select active doctors and branches
- Configure appointment capacity
- Monitor appointment occupancy
- Filter sessions by branch, doctor and status
- Prevent overlapping doctor schedules

## Architecture

```mermaid
flowchart TD
    A[Patient Portal] --> E[Express REST API]
    B[Receptionist Portal] --> E
    C[Admin Portal] --> E
    E --> F[JWT Authentication]
    F --> G[Role and Branch Authorization]
    G --> H[Input Validation]
    H --> I[Business Logic Services]
    I --> J[Prisma ORM]
    J --> K[(PostgreSQL)]
```

## Appointment Booking Transaction

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant DB as PostgreSQL

    Client->>API: POST /api/appointments
    API->>API: Authenticate and authorize
    API->>DB: Begin transaction
    API->>DB: Lock session row FOR UPDATE
    API->>DB: Check session availability
    API->>DB: Check duplicate appointment
    API->>DB: Count non-cancelled appointments

    alt Capacity available
        API->>DB: Create appointment
        API->>DB: Increment nextSerial
        API->>DB: Commit transaction
        API-->>Client: 201 Created
    else Booking rejected
        API->>DB: Rollback transaction
        API-->>Client: Appropriate error response
    end
```

## Database Integrity

- PostgreSQL row-level locking
- Prisma interactive transactions
- Read Committed transaction isolation
- Unique patient-session constraints
- Unique session-serial constraints
- Transactional capacity enforcement
- Monotonically increasing appointment serials

Booking and cancellation operations acquire the same
session-level lock to maintain consistent capacity.

Doctor scheduling uses doctor-level locking to prevent
concurrent overlapping consultation sessions.

## Security

- JWT authentication
- Role-based authorization
- Receptionist branch restrictions
- Patient appointment ownership verification
- Server-side input validation
- Password hashing
- Login rate limiting
- Restricted test database configuration

## Automated Testing

| Test Category | Unique Tests |
|---|---:|
| Authentication and authorization | 13 |
| Backend integration and concurrency | 25 |
| Admin browser tests | 12 |
| Receptionist browser tests | 12 |
| Login responsiveness | 6 |
| Total | 68 |

All 68 unique automated tests passed during
Phase 2 verification.

### Concurrency Scenarios

- Concurrent overlapping doctor schedules
- Concurrent duplicate patient bookings
- Multiple patients competing for the final slot
- Unique serial allocation under concurrent booking

### Verified Last-Slot Race

Two simultaneous booking requests competed for one slot.

- Successful bookings: 1
- Rejected bookings: 1
- Overbookings: 0

The resulting database state was independently verified.

## Technical Decisions and Trade-offs

### PostgreSQL Instead of In-Memory Locking

Database-level locks protect booking operations across
multiple application processes using the same database.

### REST API

REST was selected for straightforward implementation,
testing and frontend integration.

### JavaScript Instead of TypeScript

JavaScript was selected to reduce implementation
complexity within the assignment deadline.

### Shared Patient Directory

Authorized receptionists can search the shared patient
directory. Appointment access remains branch-restricted.

### Cancellation Policy

Cancellation releases appointment capacity, but previously
allocated serial numbers are never reused.

The current uniqueness rule prevents the same patient
from rebooking the same session after cancellation.

### Time Zone

The administrator scheduling form uses Bangladesh time
(UTC+06:00). API timestamps are transmitted in ISO format.

## Known Limitations

- Session listing is currently limited to 100 records.
- Session editing and closure APIs are not implemented.
- Browser testing currently covers Chromium.
- Automated tests do not establish full accessibility compliance.
- Concurrency tests are not comprehensive load tests.
- Authentication state is currently stored in React memory.
- Complete browser submission workflows require further coverage.
- Real-time queue management is planned for Phase 3.
- Notifications and audit logging are planned for Phase 4.
- Cloud deployment remains pending.

## Test Evidence

- [Receptionist Test Report](sqa/phase-2-receptionist-test-results.md)
- [Admin Test Report](sqa/phase-2-admin-test-results.md)
- [Integration Test Report](sqa/phase-2-integration-test-results.md)
- [Concurrency Test Evidence](sqa/phase-2-concurrency-results.txt)

## Status

Phase 2 implementation and its main automated test
suites are complete. Final merge and publication are pending.
