# Phase 5 — Production Deployment Follow-up

Date: 29 December 2026

## Deployment Configuration

- Backend: Render
- Frontend: Vercel
- Database: Neon PostgreSQL
- Render deployment branch: main
- Render auto-deploy: After CI Checks Pass
- Health endpoint: /api/health

## Production Health

The production health endpoint returned HTTP 200:

    {"status":"ok","database":"connected"}

Render startup logs confirmed:

- Node.js server running on port 10000.
- Database connected.
- Socket.IO ready.
- Web service live.

## Authentication Verification

Invalid fictional credentials returned HTTP 401.

The production login rate limiter returned:

- Request limit: 15
- Window: 900 seconds
- Remaining attempts decreased after successive requests.

## Reverse Proxy Limitation

TRUST_PROXY_HOPS remains configured as 0.

A preliminary comparison across reported network connections
showed a continuing decrease in the rate-limit counter.
This suggests that requests may share a proxy-based rate-limit
bucket.

Independent client IP isolation has not been established.

The existing conservative configuration is retained rather
than trusting an unverified number of proxy hops.

Before real-world deployment, the trusted proxy topology,
forwarded-header integrity and client rate-limit isolation
must be verified.

## Outstanding Verification

- Automatic deployment after the next main branch update.
- Complete production appointment lifecycle.
- Production client IP isolation.

## Conclusion

The cloud backend is operational and connected to its database.
Authentication and rate-limit counting have been verified.

The deployment is suitable for academic demonstration, subject
to the documented limitations. Production security hardening
remains necessary before real healthcare use.
