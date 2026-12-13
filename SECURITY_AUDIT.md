# Security & Production Hardening Audit

Author: Citlaly Juarez

Date: December 12, 2026

Branch: lab/security-hardening

## Scope

This assignment hardens a local production-mode Docker deployment using
fictional property records. The Express/Vite examples were adapted to
Next.js Route Handlers, standalone output, and an NGINX reverse proxy.

These results do not establish that the hosted Vercel or Supabase
production environments have been hardened.

## Secrets and Git history

Initial metadata checks found no tracked environment files, no matching
environment-file history, and no occurrence of the rubric's example
password in fetched history. The repository was not a shallow clone.

Gitleaks v8.30.1 scanned all fetched Git refs and commit-eligible files.
The scanner ran with redaction, no container network access, and
read-only source mounts.

The initial file scan flagged a Docker image SHA-256 identifier in the
container evidence. Inspection identified it as an image identifier,
rather than a credential. The initial report was preserved, the image
identifier was omitted from the presentation log, and the repeat scan
reported zero potential findings. Scanner rules were not disabled.

No verified credential exposure was identified by these checks.
No history rewrite or force push was performed.

New database-owner, database-reader, and Redis passwords use 24 random
bytes each, generated with Python's cryptographic secrets module.
The resulting .env.security.local file is ignored, has mode 0600,
is excluded from the Docker build context, and is absent from the
running application container. Credential values were not printed.

A managed secret store should replace this local environment-file
approach for actual hosting. Zero scanner findings are not a guarantee
that no secrets exist.

## Dependency remediation

The initial npm audit reported seven moderate findings and one critical
finding, all in development dependencies. The production-only audit
reported zero findings.

Compatible updates were applied using npm audit fix --ignore-scripts,
without --force. The subsequent full audit reported zero findings.
All 45 unit tests, ESLint, and the production build passed.

This does not replace scanning container operating-system packages.

## HTTP security and origin restrictions

Next.js disables X-Powered-By. NGINX also hides that upstream header.

Responses include:
- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- Referrer-Policy: strict-origin-when-cross-origin
- Content-Security-Policy: base-uri 'self'; object-src 'none'; frame-ancestors 'none'

DENY is stricter than the rubric's SAMEORIGIN example.
This CSP is a limited baseline, not a complete script-source policy.

Both implemented API routes check the exact FRONTEND_URL.
An unapproved Origin returns 403 without Access-Control-Allow-Origin.
Requests without Origin remain allowed. CORS is not authentication.

Preflights permit GET and HEAD with Content-Type or Authorization.
The current application has no POST action to advertise.

NGINX enforces a 10 KiB request-body limit. A 10,241-byte POST returned
413. No JSON-consuming POST handler is currently implemented.

The local approved origin is http://localhost:8080.
A public deployment requires the actual HTTPS origin and TLS setup.
HSTS was not enabled for this local HTTP exercise.

## Input validation and SQL

The listings API validates:
- minPrice: decimal integer from 0 through 100000000.
- propertyType: all, single-family, condo, or townhouse.
- No unknown or repeated query parameters.

Invalid inputs return controlled 400 JSON responses.
SQL uses $1 and $2 parameters and LIMIT 50.
User input is not concatenated into SQL.

A guarded schema update adds property_type only to the isolated
neighborhood_chaos database. Its three fictional houses are classified
as single-family. No hosted Supabase migration was applied.

Existing city and bedroom controls continue filtering loaded records
in the browser.

## Rate limiting

The listings endpoint permits 100 requests per 15-minute client window.
The hardened Docker deployment requires Redis. A Lua script atomically
increments the counter and sets its expiry.

Blocked responses return 429, Retry-After, and rate-limit headers.
NGINX replaces client-supplied forwarding addresses.
The private API trusts that explicitly configured proxy.

Outside the trusted-proxy configuration, forwarded addresses are ignored
and clients share a conservative identity. The ordinary demonstration
can use an in-process counter; that fallback is not a distributed limit.
Hardened mode returns 503 if request protection is unavailable.

Observed burst:
- Remaining allowance after baseline: 83.
- Requests sent: 105.
- HTTP 200: 83.
- HTTP 429: 22.
- Final five statuses: 429, 429, 429, 429, 429.
- Rotating forwarded-IP headers did not bypass the limit.

Earlier verification requests explain the reduced remaining allowance.
Health checks are intentionally exempt from the listings limiter.

There is no admin-sync or lead-submission route on this branch.
The strict five-per-hour tier and admin-key requirement therefore have
no existing action endpoint to attach to. They must be implemented and
tested before adding such an endpoint.

## Docker and database isolation

The app uses a multi-stage Node 24 build and runs compiled standalone
output as node. NGINX runs as nginx and forwards requests to Next.js.

The app and proxy have read-only root filesystems, temporary writable
mounts, dropped capabilities, no-new-privileges, and resource limits.

Only loopback port 8080 is published. The app, database, and Redis
publish no host ports. Internal networks separate app and data traffic.
Redis requires authentication.

The database account security_reader can SELECT but cannot INSERT,
UPDATE, or DELETE. A harmless DELETE WHERE false attempt was denied
with SQLSTATE 42501. All three records remained intact.

PostgreSQL uses its official entrypoint for startup privileges.
Its empty configured-user field is not proof of a runtime OS user.

An initial NGINX failure exposed temporary-directory defaults on a
read-only path. Moving all temporary paths to /tmp resolved it.
All four services subsequently passed their health checks.

## Verification evidence

- [HTTP checks](docs/evidence/security/http-checks.json): 12 passed.
- [Browser tests](docs/evidence/security/browser-tests.txt): six passed.
- [Container users](docs/evidence/security/container-checks.txt).
- [Container isolation](docs/evidence/security/container-isolation.json).
- [Database privileges](docs/evidence/security/database-permissions.json).
- [Rate limiting](docs/evidence/security/rate-limit.json).
- [Audit before](docs/evidence/security/audit-before.json).
- [Production audit before](docs/evidence/security/audit-production-before.json).
- [Audit after](docs/evidence/security/audit-after.json).
- [Initial secrets scan](docs/evidence/security/secrets-scan.initial.json).
- [Final secrets scan](docs/evidence/security/secrets-scan.json).

Browser coverage includes core browsing, favorites, filtering, invalid
bedroom input, accessibility checks, broken images, and outage recovery.
Automated accessibility checks are not full accessibility certification.

## Reproduction

1. Run npm ci and python3 scripts/security/create-env.py.
2. Start docker-compose.prod.yml with --env-file .env.security.local,
   using up --build -d --wait.
3. Run python3 scripts/security/verify-http.py.
4. Install Playwright Chromium and run playwright.security.config.ts.
5. Run verify-db.mjs through the API container's Node process.
6. Run python3 scripts/security/verify-containers.py.
7. Run python3 scripts/security/verify-rate-limit.py last.
8. Pull zricethezav/gitleaks:v8.30.1 and run scan-secrets.py.

Allow the rate-limit window to expire before repeating browsing checks.
Never publish the credential file or expanded Docker configuration.

## Limitations and remaining work

- Local fictional records only; hosted production was not verified.
- Redis outages and multi-replica failure scenarios were not exercised.
- Additional proxies or shared gateways need deployment-specific IP review.
- Base-image tags need a maintenance and digest-pinning policy.
- Container OS vulnerabilities were not scanned.
- TLS, backup restoration, monitoring, and independent penetration
  testing remain outside the demonstrated scope.
- Secret scanning excludes unfetched/deleted refs, external systems,
  readable text inside screenshots, and unknown secret formats.

## Individual contribution and AI assistance

Citlaly Juarez executed setup, remediation, and verification commands
and supplied the observed outputs. ChatGPT assisted with interpretation,
code, tests, troubleshooting, and documentation.

## References

- https://nextjs.org/docs/app/api-reference/config/next-config-js/headers
- https://nextjs.org/docs/app/api-reference/config/next-config-js/output
- https://nextjs.org/docs/app/api-reference/file-conventions/route
- https://redis.io/docs/latest/commands/incr/
- https://docs.docker.com/compose/how-tos/networking/
- https://github.com/gitleaks/gitleaks

## Verification screenshots

- [Screenshot 2026-12-12 at 4.57.15 PM.png](docs/evidence/security/screenshots/Screenshot%202026-12-12%20at%204.57.15%20PM.png)
- [Screenshot 2026-12-12 at 4.59.03 PM.png](docs/evidence/security/screenshots/Screenshot%202026-12-12%20at%204.59.03%20PM.png)
- [Screenshot 2026-12-12 at 4.59.17 PM.png](docs/evidence/security/screenshots/Screenshot%202026-12-12%20at%204.59.17%20PM.png)
