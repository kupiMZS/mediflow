# MediFlow Database Design

## 1. Overview

MediFlow uses PostgreSQL as its relational database
and Prisma as its Object-Relational Mapping (ORM) layer.

The database supports user authentication, role-based
authorization, patient management, doctor scheduling,
appointment booking, queue management, notifications,
and audit logging.

## 2. Entity Relationship Diagram

```mermaid
erDiagram

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        Role role
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    Patient {
        string id PK
        string userId FK,UK
        string name
        string phone
        date dateOfBirth
        datetime createdAt
        datetime updatedAt
    }

    Doctor {
        string id PK
        string userId FK,UK
        string specialization
    }

    Branch {
        string id PK
        string name UK
        string address
        datetime createdAt
    }

    StaffBranch {
        string userId PK,FK
        string branchId PK,FK
    }

    Session {
        string id PK
        string doctorId FK
        string branchId FK
        datetime startsAt
        datetime endsAt
        int capacity
        int nextSerial
        SessionStatus status
        datetime createdAt
        datetime updatedAt
    }

    Appointment {
        string id PK
        string patientId FK
        string sessionId FK
        int serial
        AppointmentStatus status
        datetime checkedInAt
        datetime calledAt
        datetime completedAt
        datetime createdAt
        datetime updatedAt
    }

    Notification {
        string id PK
        string userId FK
        string title
        string message
        datetime readAt
        datetime createdAt
    }

    AuditLog {
        string id PK
        string actorId FK
        string action
        string entity
        string entityId
        json details
        datetime createdAt
    }

    User |o--o| Patient : owns
    User ||--o| Doctor : owns
    User ||--o{ StaffBranch : assigned
    Branch ||--o{ StaffBranch : contains
    Branch ||--o{ Session : hosts
    Doctor ||--o{ Session : conducts
    Patient ||--o{ Appointment : books
    Session ||--o{ Appointment : contains
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : generates
```

## 3. Database Entities

| Entity | Responsibility |
|---|---|
| User | Authentication and role management |
| Patient | Patient information |
| Doctor | Doctor profile and specialization |
| Branch | Healthcare facility locations |
| StaffBranch | Staff-to-branch assignments |
| Session | Doctor consultation schedules |
| Appointment | Appointment booking and queue status |
| Notification | Persistent user notifications |
| AuditLog | Traceability of system activities |

## 4. User Roles

- ADMIN
- DOCTOR
- RECEPTIONIST
- PATIENT

## 5. Session Status

- OPEN
- CLOSED
- CANCELLED

## 6. Appointment Status

- BOOKED
- CHECKED_IN
- IN_CONSULTATION
- COMPLETED
- CANCELLED
- NO_SHOW

## 7. Database Integrity Rules

- User email addresses must be unique.
- Branch names must be unique.
- Each linked patient account must be unique.
- Each doctor account must be unique.
- StaffBranch uses a composite primary key.
- Appointment serial numbers must be unique per session.
- Each patient can have only one appointment per session.
- Session capacity must be positive.
- Session end time must be later than its start time.
- Session nextSerial must be positive.
- Appointment serial numbers must be positive.
- At most one appointment may be in consultation per session.
- Foreign keys preserve relational integrity.

The custom SQL constraints must be verified against
the deployed database before being reported as enforced.

## 8. Concurrency and Transaction Management

Phase 2 will introduce transactional appointment booking
and queue operations to enforce session capacity and
prevent race conditions.

## 9. Database Environments

| Database | Purpose |
|---|---|
| mediflow | Application development |
| mediflow_test | Isolated automated integration testing |
| mediflow_shadow | Prisma migration development |

## 10. Source of Truth

The complete database schema is available in:

backend/prisma/schema.prisma

Database migration history is available in:

backend/prisma/migrations/

