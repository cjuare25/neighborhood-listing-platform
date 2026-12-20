# Project Evidence

## Chaos & Resilience Drill Log

Tester: Citlaly Juarez
Date: December 12, 2026
Branch: lab/chaos-resilience

### Environment

Next.js ran in GitHub Codespaces with isolated PostgreSQL and Redis
containers containing fictional listings. Browser and VoiceOver checks
used a MacBook. Hosted Supabase data was not modified.

### Database disconnect

Stopped the database container and refreshed the page.
The outage alert and Retry Connection button appeared while the search
controls remained available. After database restoration, three cards returned.

An automated regression separately verified keyboard navigation to Retry
Connection and Enter activation without reloading the document.
Exact manual recovery keystrokes were not separately recorded.

### Broken image

Changed property 1 to a missing local image path.
The gray placeholder preserved card alignment and property information.
Restored the original path and confirmed the photograph returned.

The browser test also verified 16:9 dimensions and a working favorite toggle.

### Upstream HTTP 500 experiment

- Attempts: 3.
- Retry delays: [2007, 4028] milliseconds.
- Final state: failed.
- Failed job retained: True.
- Listings before: 3.
- Listings after: 3.
- Matching listing hashes: True.

This used a local HTTP failure fixture with real BullMQ, Redis, and PostgreSQL.
It did not test a live MLS integration. The processor has no database write
path, so this does not establish production importer transaction safety.
Next.js ran outside Docker; PostgreSQL and Redis ran inside Docker.

### Keyboard and VoiceOver

| Task | Result |
| --- | --- |
| Landmark navigation | Pass, tester-reported; exact announcements not recorded. |
| Filters | Pass, tester-reported; screenshot shows Long Beach and minimum one bedroom returning one listing. |
| Sponsor identification | Pass for demonstration disclosure, tester-reported; no destination link exists. |
| Property facts | Pass for displayed address, city, price, bedrooms, and bathrooms, tester-reported. |
| Favorite toggle | Pass, tester-reported; automated browser coverage also verifies pressed-state changes. |

The VoiceOver caption screenshot shows:
"1 property found. City: Long Beach, CA. Minimum bedrooms: 1+."

Screen covering/dimming and a teammate observer were not recorded.
Square footage is not displayed. Sponsor conversion was not tested.

### Verification

- 12 unit tests passed.
- Six browser tests passed, including two chaos regressions and accessibility.
- ESLint and production build passed.

Logs and the retry report are in docs/evidence/chaos/.

### Corrections during testing

Added an explicit ioredis client and corrected queue cleanup after the first
experiment could not initialize Redis.
Scoped the outage test to main after its alert selector also matched
Next.js's route announcer. All six browser tests subsequently passed.

### Reproduction

Start the containers with:
docker compose -f docker-compose.chaos.yml up -d --wait

Build and start the app with:
npm run build
CHAOS_DATABASE_ENABLED=true npm run start -- --hostname 0.0.0.0

Run the retry experiment in another terminal:
CHAOS_DATABASE_ENABLED=true node scripts/chaos/verify-sync-retries.mjs

Stop the app before running Playwright's managed server:
CHAOS_DATABASE_ENABLED=true CI=true npx playwright test --workers=1

Without the database flag, the endpoint serves existing demonstration data.

### Contribution and AI assistance

Citlaly Juarez executed the setup, drills, tests, and VoiceOver checks,
and supplied screenshots and observations.
ChatGPT assisted with code, debugging, test preparation, and documentation.

### Screenshots

- [Screenshot 2026-12-12 at 1.31.34 AM.png](docs/evidence/chaos/Screenshot%202026-12-12%20at%201.31.34%20AM.png)
- [Screenshot 2026-12-12 at 1.32.15 AM.png](docs/evidence/chaos/Screenshot%202026-12-12%20at%201.32.15%20AM.png)
- [Screenshot 2026-12-12 at 1.35.22 AM.png](docs/evidence/chaos/Screenshot%202026-12-12%20at%201.35.22%20AM.png)
- [Screenshot 2026-12-12 at 1.36.22 AM.png](docs/evidence/chaos/Screenshot%202026-12-12%20at%201.36.22%20AM.png)
- [Screenshot 2026-12-12 at 1.37.48 AM.png](docs/evidence/chaos/Screenshot%202026-12-12%20at%201.37.48%20AM.png)
- [Screenshot 2026-12-12 at 1.38.16 AM.png](docs/evidence/chaos/Screenshot%202026-12-12%20at%201.38.16%20AM.png)
- [Screenshot 2026-12-12 at 1.38.54 AM.png](docs/evidence/chaos/Screenshot%202026-12-12%20at%201.38.54%20AM.png)
- [Screenshot 2026-12-12 at 1.58.38 AM.png](docs/evidence/chaos/Screenshot%202026-12-12%20at%201.58.38%20AM.png)

## Security & Production Hardening Audit

See [the security audit](SECURITY_AUDIT.md) for changes, verification evidence, reproduction steps, and limitations.

## Technical Implementation assignment

- [Implementation report](TECHNICAL_IMPLEMENTATION.md)
- [ChatGPT and Gemini review](docs/technical/AI_REVIEW.md)
- [Production browser results](docs/evidence/technical/production-browser-tests.txt)
- [Docker audit results](docs/evidence/technical/audits/summary.json)

## Telemetry Pipeline and Decision-Support Metrics Audit

- [Five-metric specification and executable SQL](TELEMETRY_METRICS_AUDIT.md)
- [Synthetic PostgreSQL and HTTP verification](docs/evidence/telemetry/ctr-integration.json)
- [Unit and route tests](docs/evidence/telemetry/unit-tests.txt)

## Lab 5: PostgreSQL, Supabase, CRUD, and RLS

- [Lab report and reproduction](LAB5_DATABASE.md)
- [Entity relationships](docs/lab5/ERD.md)
- [AI collaboration](docs/lab5/AI_LOG.md)
- [RLS verification](docs/evidence/lab5/rls-http.json)
- [CRUD verification](docs/evidence/lab5/crud-api.json)
- [Credential isolation](docs/evidence/lab5/secret-hygiene.json)

## Lab 6: Contextual Sponsor Matching

- Report: [LAB6_SPONSOR_MATCHING.md](LAB6_SPONSOR_MATCHING.md)
- AI decisions: [docs/lab6/AI_LOG.md](docs/lab6/AI_LOG.md)
- Evidence: [docs/evidence/lab6/](docs/evidence/lab6/)

## Applied AppSec and WCAG 2.1 AA Audit

- Report: [APPSEC_WCAG_AUDIT.md](APPSEC_WCAG_AUDIT.md)
- Evidence: [docs/evidence/appsec-wcag/](docs/evidence/appsec-wcag/)
- Reproducible checks: [scripts/audit/](scripts/audit/)
- Remediation: explicit Lab 6 panel background fixes dark-mode contrast.

## Lab 7 — Media pipeline and reviewed copy

- Report: [LAB7_MEDIA_COPY.md](LAB7_MEDIA_COPY.md)
- Evidence: [docs/evidence/lab7](docs/evidence/lab7/)
- AI collaboration: [docs/lab7/AI_LOG.md](docs/lab7/AI_LOG.md)
- Correction procedure: [docs/lab7/CONTENT_CORRECTIONS.md](docs/lab7/CONTENT_CORRECTIONS.md)
