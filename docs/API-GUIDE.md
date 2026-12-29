# MediFlow API Guide

## 1. Overview

MediFlow provides a REST API for healthcare center
management, appointment booking, queue management,
notifications and administrative activity tracking.

## 2. API Environments

### Production

https://mediflow-6aqj.onrender.com/api

### Local Development

http://localhost:5000/api

## 3. Interactive API Documentation

Production URL (available after the latest backend deployment):

https://mediflow-6aqj.onrender.com/api/docs/

The local documentation is available immediately:

Local:

http://localhost:5000/api/docs/

OpenAPI JSON:

https://mediflow-6aqj.onrender.com/api/docs.json

## 4. Authentication

MediFlow uses JWT-based authentication.

### Login

POST /auth/login

Example request:

```json
{
  "email": "admin@mediflow.demo",
  "password": "YOUR_DEMO_PASSWORD"
}
```

The API returns an access token.

For protected endpoints, include:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

In Swagger UI:

1. Open the Authorize button.
2. Enter your JWT token.
3. Authorize the session.
4. Execute the required endpoint.

Never commit passwords or access tokens to Git.

## 5. User Roles

| Role | Main responsibilities |
|---|---|
| ADMIN | Administrative management, sessions and audit records |
| DOCTOR | Consultation and queue management |
| RECEPTIONIST | Patient registration and check-in |
| PATIENT | Appointment booking and queue tracking |

Access is enforced by the backend.

## 6. Main API Modules

| Module | Base path | Purpose |
|---|---|---|
| Authentication | /auth | Login and identity |
| Branches | /branches | Branch information |
| Doctors | /doctors | Doctor availability |
| Patients | /patients | Patient registration and profiles |
| Sessions | /sessions | Consultation schedules |
| Appointments | /appointments | Appointment lifecycle |
| Queue | /queue | Check-in and consultation workflow |
| Notifications | /notifications | Personal notifications |
| Audit | /audit-logs | Administrative activity history |

## 7. Important Business Workflows

### Appointment Workflow

1. Patient authenticates.
2. Patient views available sessions.
3. Patient books an appointment.
4. Backend validates session capacity.
5. Appointment receives a unique serial.

### Consultation Workflow

1. Receptionist checks in the patient.
2. Doctor calls the next patient.
3. Patient enters consultation.
4. Doctor completes the consultation.
5. Queue and notification updates are published.

### Notification Workflow

Users can retrieve their personal notifications,
check unread counts and mark notifications as read.

Notification ownership is enforced using the
authenticated user identity.

### Audit Workflow

Administrators can review recorded activities,
filter audit records and inspect activity statistics.

## 8. Error Handling

The API uses appropriate HTTP status codes.

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid request |
| 401 | Authentication required or invalid |
| 403 | Insufficient permissions |
| 404 | Resource not found |
| 409 | Conflicting operation |
| 429 | Rate limit exceeded |
| 500 | Internal server error |
| 503 | Service unavailable |

Error responses use a consistent JSON structure
where applicable.

## 9. Data Integrity and Security

- JWT authentication.
- Role-based authorization.
- Server-side request validation.
- Database transactions for critical operations.
- Unique appointment serial constraints.
- Appointment lifecycle validation.
- Private notification ownership.
- Administrative audit records.
- Environment-based secret management.

## 10. Testing

Run backend tests:

```bash
cd backend
npm test
```

Validate the Prisma schema:

```bash
npx prisma validate
```

Run frontend checks:

```bash
cd frontend
npm run lint
npm run build
```

## 11. Important Notes

- All demonstration patient information is fictional.
- Production demo credentials are provided separately
  for evaluation.
- Never use real patient information for testing.
- Production credentials must not be committed to Git.
- The API documentation describes the implemented
  application functionality.
