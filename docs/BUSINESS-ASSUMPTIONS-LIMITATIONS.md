# MediFlow — Business Assumptions and Limitations

## 1. Purpose

This document explains the business assumptions,
implementation scope, known limitations and potential
future improvements of MediFlow.

The project prioritizes reliable appointment booking,
real-time queue management, role-based access,
notifications and operational accountability.

It does not attempt to implement every function
of a complete hospital management system.

## 2. Business Understanding

MediFlow addresses several operational challenges
identified in the healthcare business scenario:

- Difficulty finding available doctors.
- Appointment scheduling conflicts.
- Appointment overbooking.
- Long and unpredictable waiting times.
- Limited visibility into queue progress.
- Coordination difficulties between patients,
  receptionists and doctors.
- Lack of persistent operational notifications.
- Limited accountability for important activities.
- Challenges maintaining access boundaries
  across different user roles and branches.

The application focuses on improving the appointment
and consultation experience.

## 3. Business Assumptions

### 3.1 Organization Structure

- The healthcare organization operates multiple branches.
- Each consultation session belongs to one branch.
- A consultation session is assigned to one doctor.
- Receptionists may be assigned to specific branches.
- Administrators have organization-wide access
  to supported administrative functions.

### 3.2 User Roles

The application supports four primary roles.

| Role | Assumed responsibilities |
|---|---|
| ADMIN | Administrative oversight and session management |
| DOCTOR | Consultation and queue management |
| RECEPTIONIST | Patient registration and appointment check-in |
| PATIENT | Appointment booking and personal queue tracking |

Each role receives access according to its
business responsibilities.

### 3.3 Appointment Management

- Patients book appointments against available sessions.
- Each session has a predefined capacity.
- Each appointment receives a unique serial number.
- A patient cannot book the same session twice.
- Cancellation follows the implemented appointment
  lifecycle rules.
- Appointment capacity must remain consistent
  during concurrent booking requests.

### 3.4 Queue Management

- Receptionists check in registered patients.
- Doctors call the next eligible patient.
- Only one active consultation is permitted
  within a session.
- Patients can monitor their queue position.
- Queue estimates are indicative and may change
  as consultation progress changes.

### 3.5 Notifications

- Notifications are associated with individual users.
- Users can retrieve and manage their own notifications.
- Real-time updates signal when notification data changes.
- Delivery of an in-app notification does not guarantee
  that a user has immediately seen it.

### 3.6 Data and Privacy

- All demonstration patient information is fictional.
- Patient records are shared only through authorized
  application workflows.
- Sensitive information must not be exposed to
  unauthorized roles.
- Production deployment would require additional
  organizational privacy and compliance controls.

### 3.7 Time and Scheduling

- Bangladesh Standard Time (UTC+06:00) is used
  by the scheduling interface.
- API timestamps use ISO date-time representations.
- Server-side time is used for time-sensitive
  appointment and queue operations.

## 4. Selected Implementation Scope

The following areas receive implementation priority.

| Business area | MediFlow implementation |
|---|---|
| Authentication | JWT-based authentication |
| Access control | Role-based and branch-aware authorization |
| Patient management | Patient registration and search |
| Doctor availability | Doctor and session listing |
| Appointment booking | Transactional booking and capacity enforcement |
| Reception operations | Appointment check-in |
| Consultation | Call Next and completion workflow |
| Queue visibility | Patient queue position and live updates |
| Notifications | Persistent personal notifications |
| Accountability | Administrative audit records |
| Documentation | ERD, API documentation and engineering reports |
| Deployment | Cloud-hosted frontend, backend and database |

## 5. Deliberately Excluded Business Areas

The following areas were not included in the
current implementation scope.

### 5.1 Diagnostic Laboratory Management

The current system does not provide:

- Laboratory sample registration.
- Sample collection and tracking.
- Diagnostic test processing.
- Report generation and approval.
- Patient access to diagnostic reports.

These require a separate diagnostic workflow
and additional data models.

### 5.2 Financial Management

The current application does not implement:

- Consultation fee collection.
- Diagnostic billing.
- Partial payments.
- Outstanding balance management.
- Refund processing.
- Financial reconciliation.

A dedicated billing and payment module
would be required.

### 5.3 Electronic Medical Records

The application does not implement a complete
electronic medical record system.

Clinical history, prescriptions, diagnosis records,
medical attachments and treatment plans are outside
the current scope.

### 5.4 Advanced Business Analytics

The application does not provide a complete
business intelligence platform.

Advanced reporting such as branch profitability,
revenue trends, doctor utilization and diagnostic
performance would require additional modules.

### 5.5 Automated External Communication

The current application primarily provides
in-app notifications and real-time update signals.

The following integrations are not implemented:

- SMS gateways.
- WhatsApp notifications.
- Automated telephone calls.
- External email delivery workflows.

### 5.6 Advanced Scheduling Management

The current implementation focuses on creating
and listing consultation sessions.

A complete scheduling management workflow,
including comprehensive session editing,
rescheduling and automated patient communication,
requires further development.

## 6. Known Technical Limitations

- The application is not a complete hospital
  information management system.
- Session listing has a documented limit of
  100 records in the earlier implementation.
- Browser automation primarily covers Chromium.
- Automated tests do not establish full accessibility
  compliance.
- Existing concurrency tests are not substitutes
  for comprehensive production load testing.
- Authentication state is maintained in React memory.
- The current application does not establish
  enterprise-level disaster recovery.
- Real-time update delivery depends on active
  network connectivity.
- The estimated queue waiting time is an approximation,
  not a guaranteed consultation time.
- Production verification uses demonstration accounts
  and does not establish certification for regulated
  healthcare environments.

## 7. Future Improvements

### Priority 1 — Operational Reliability

- Comprehensive session editing and rescheduling.
- Patient communication for schedule changes.
- Stronger automated recovery procedures.
- Expanded cross-browser and accessibility testing.
- Production monitoring and alerting.

### Priority 2 — Healthcare Services

- Diagnostic laboratory management.
- Sample tracking and report approval.
- Electronic medical records.
- Prescription management.
- Follow-up appointment management.

### Priority 3 — Financial Operations

- Consultation billing.
- Diagnostic payment management.
- Refunds and outstanding balances.
- Financial reporting and reconciliation.

### Priority 4 — Business Intelligence

- Branch-wise operational dashboards.
- Doctor utilization reports.
- Appointment completion statistics.
- Patient activity trends.
- Revenue and service performance analytics.

### Priority 5 — Integrations and Scale

- SMS and email communication.
- External payment integrations.
- Improved horizontal scaling.
- Backup and disaster recovery automation.
- Comprehensive security and privacy assessments.

## 8. Business and Technical Trade-offs

The project deliberately prioritizes a smaller
number of important workflows over a large number
of incomplete features.

For example:

- Transactional booking was prioritized over
  implementing every possible healthcare module.
- Database constraints were prioritized over
  relying exclusively on frontend validation.
- Role-based access was prioritized over
  unrestricted shared data access.
- Real-time queue updates were prioritized over
  repeated manual page refreshes.
- Persistent audit records were prioritized over
  relying on manually maintained activity reports.

These decisions support reliability and demonstrate
practical problem-solving within the project scope.

## 9. Production Readiness Considerations

MediFlow is a functional academic demonstration,
not a certified clinical information system.

Before deployment in a real healthcare organization,
additional work would be necessary, including:

- Formal security assessment.
- Applicable healthcare privacy compliance review.
- Encrypted backup and recovery procedures.
- Operational monitoring and incident response.
- Stronger session and device management.
- Formal access reviews and retention policies.
- Load and resilience testing.
- Staff training and operational procedures.

No real patient information should be used
in the demonstration environment.

## 10. Conclusion

MediFlow addresses the most important challenges
within its selected scope: appointment booking,
consultation queue coordination, real-time updates,
notifications and operational accountability.

The project demonstrates how a focused full-stack
application can improve healthcare operations
without introducing unnecessary architectural
complexity.

Its modular structure and documented trade-offs
provide a foundation for future development
into a broader healthcare management platform.
