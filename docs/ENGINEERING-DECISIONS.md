# MediFlow — Engineering Decisions

## 1. Purpose

This document explains the major technical decisions
behind MediFlow, including the alternatives considered,
implementation rationale and engineering trade-offs.

## 2. Application Architecture

**Decision:** Modular monolithic architecture.

MediFlow uses a single Express backend organized into
independent feature modules.

Feature areas are organized into modules with
dedicated routes and related responsibilities.
Validation and service-layer separation are used
where implemented.

**Rationale:**
- Clear separation of responsibilities.
- Easier maintenance and debugging.
- Reduced deployment complexity.
- Suitable for the project's current scope.

Microservices were not introduced because their
operational complexity was unnecessary.

## 3. REST API

**Decision:** REST for client-server communication.

The frontend communicates with backend resources
through HTTP endpoints.

**Rationale:**
- Simple integration with React.
- Clear resource-oriented endpoints.
- Straightforward authentication and authorization.
- Easy API testing and documentation.

OpenAPI and Swagger provide interactive API
documentation.

## 4. PostgreSQL and Prisma

**Decision:** PostgreSQL with Prisma ORM.

PostgreSQL provides relational integrity, transactions,
unique constraints and row-level locking.

Prisma provides structured database access and
transaction management.

**Rationale:**
- Reliable relational data management.
- Strong consistency for appointment operations.
- Database-enforced uniqueness.
- Maintainable database queries.

## 5. Transactional Appointment Booking

**Decision:** Database-level concurrency control.

Appointment booking uses database transactions,
database-level locking and integrity constraints.

Unique constraints enforce:
- One serial per session.
- One appointment per patient per session.

Capacity checks and appointment creation are
performed within the transaction.

**Rationale:**

Application-level checks alone cannot prevent
simultaneous requests from exceeding session capacity.

Database-level coordination protects against
concurrent booking conflicts.

## 6. JWT Authentication and RBAC

**Decision:** JWT-based authentication with
role-based authorization.

MediFlow supports four roles:

- ADMIN
- DOCTOR
- RECEPTIONIST
- PATIENT

Protected operations enforce role permissions.
Receptionists are additionally restricted to their
assigned branches where applicable.

**Rationale:**
- Centralized authentication.
- Explicit permission boundaries.
- Consistent backend authorization.
- Separation of responsibilities between users.

## 7. Zod Validation

**Decision:** Server-side request validation using Zod.

Incoming request data is validated before reaching
business logic.

**Rationale:**
- Reject invalid input early.
- Enforce data formats and constraints.
- Reduce unexpected service-layer errors.
- Maintain consistent validation rules.

## 8. Socket.IO for Real-Time Communication

**Decision:** Socket.IO for live queue and notification
updates.

HTTP remains responsible for normal API operations.
Socket.IO handles real-time communication.

Authenticated connections and authorized rooms
restrict access to relevant updates.

**Rationale:**
- Immediate queue updates.
- Reduced manual refresh requirements.
- Private notification delivery.
- Better synchronization between user portals.

## 9. Notification Ownership

**Decision:** Derive notification ownership from the
authenticated user identity.

The backend does not trust user-supplied ownership
identifiers for personal notification access.

**Rationale:**
- Prevent cross-user notification access.
- Maintain privacy boundaries.
- Support secure notification operations.

## 10. Administrative Audit Logging

**Decision:** Persistent audit records with restricted
metadata exposure.

Audit records capture relevant operational activities
performed by authenticated users.
The API exposes only explicitly approved metadata.

**Rationale:**
- Support accountability.
- Enable administrative investigation.
- Avoid exposing arbitrary internal JSON metadata.
- Preserve a useful activity history.

## 11. JavaScript Instead of TypeScript

**Decision:** JavaScript with ES modules.

JavaScript was selected for both application layers.

**Rationale:**
- Lower implementation overhead.
- Consistent language across the stack.
- Faster development within the assignment scope.

The trade-off is reduced compile-time type checking.

## 12. Automated Testing

**Decision:** Multiple testing layers.

MediFlow uses:
- Vitest for backend automated tests.
- Supertest for HTTP integration testing.
- Socket.IO integration tests.
- Playwright for browser-based testing.
- ESLint for code quality.
- Vite production builds for frontend validation.

**Rationale:**

Different testing layers identify different classes
of defects, including authorization failures,
concurrency issues, lifecycle errors and UI problems.

## 13. Security and Configuration

**Decision:** Environment-based configuration and
server-side security controls.

The application uses:
- Password hashing.
- JWT verification.
- Login rate limiting.
- Request validation.
- Role-based authorization.
- Security middleware.
- Restricted database access for automated tests.

Secrets and database credentials are managed
through environment configuration.

## 14. Engineering Trade-offs

| Decision | Benefit | Trade-off |
|---|---|---|
| Modular monolith | Simpler deployment | Less independent scaling |
| REST API | Simple integration | Separate real-time channel |
| PostgreSQL | Strong consistency | Requires database infrastructure |
| JWT | Stateless API authentication | Token lifecycle management |
| JavaScript | Faster implementation | Less static type safety |
| Socket.IO | Live updates | Connection management complexity |
| Database locking | Safe concurrent booking | Transaction contention |

## 15. Conclusion

MediFlow prioritizes data integrity, security,
maintainability and reliable real-time workflows.

Its architecture uses established technologies
and database-level safeguards to address the
most important challenges of a multi-role
healthcare appointment management system.
