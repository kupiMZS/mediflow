# MediFlow Dependency Security Review

## Review Date

29 December 2026

## Audit Commands

- npm audit
- npm audit --omit=dev
- npm audit fix --dry-run

## Findings

The backend dependency audit reported four
high-severity findings associated with the
Prisma dependency chain.

### Underlying Vulnerabilities

1. deepmerge-ts versions below 8.0.0
   - Stack exhaustion involving recursive object graphs.
   - Advisory: GHSA-ggr8-5vv4-36mx

2. effect versions up to 3.22.0
   - Regular expression denial of service.
   - Advisory: GHSA-7589-6fvf-x4pw

### Affected Dependency Chain

Prisma -> @prisma/config -> deepmerge-ts / effect

## Remediation Assessment

The npm audit tool proposes upgrading Prisma
to version 8.0.1 using npm audit fix --force.

This is a breaking major-version upgrade.

A forced upgrade has not been performed because
it may introduce compatibility problems in the
database and application layers.

## Current Controls

- Server-side request validation.
- JWT authentication.
- Role-based authorization.
- Branch-level access control.
- Parameterized database queries.
- Database transaction isolation.
- Isolated automated testing.
- Fictional demonstration data.

These controls are not substitutes for patching
the affected dependencies.

## Verification

At the time of review:

- Backend automated tests: 173 passed.
- Socket.IO integration tests: 15 passed.
- Development API health: operational.
- PostgreSQL connection: operational.
- Authenticated WebSocket connection: verified.

## Remaining Actions

- Investigate compatible dependency updates.
- Review runtime exposure.
- Evaluate Prisma CLI dependency classification.
- Re-run dependency audits before deployment.
- Resolve or explicitly document remaining risks.

## Status

OPEN - Remediation pending.

MediFlow is an academic demonstration project
and is not approved for real clinical use.

## Dependency Classification Review

Installed versions:

- @prisma/client: 6.19.3
- prisma: 6.19.3
- @prisma/config: 6.19.3
- deepmerge-ts: 7.1.5
- effect: 3.21.0

The Prisma CLI is already classified as a
development dependency.

However, npm audit --omit=dev continues to
report the vulnerable Prisma dependency chain.

Production dependency exposure requires
further verification before deployment.

No forced upgrade or unverified dependency
override has been applied.

## Regression Verification

Following the Socket.IO server lifecycle changes:

- Backend tests: 173/173 passed.
- Test duration: 12.59 seconds.
- Development API health: operational.
- PostgreSQL connection: verified.
- Socket.IO transport: verified.

Security remediation remains open.
