# Lab 5: PostgreSQL, Supabase, CRUD, and Row-Level Security

Author: Citlaly Juarez

Branch: feature/database

## Scope

This lab uses a separate local Supabase development project,
neighborhood-listing-platform-lab5, with fictional users and records.
No hosted database migration or production deployment is claimed.

The existing Supabase UUID schema is separate from the earlier Docker
integer-ID demonstration catalog. Lab 5 uses dedicated routes and a
dedicated page rather than joining incompatible IDs.

## Submission evidence

| Scoring area | Implementation and evidence |
| --- | --- |
| Schema and migrations — 25 points | Existing schema retained; numbered Lab 5 migration tightens policies, defaults, timestamps, and validation. Clean local rebuild passed. |
| RLS design and tests — 35 points | All five tables have RLS enabled. 37 actual Supabase HTTP checks cover anonymous, owner, other owner, authenticated admin, and service-role behavior. |
| CRUD integration — 25 points | Server-only client, public GET, owner POST, authorized PATCH, schema validation, safe errors, and connected UI. 24 API checks and seven browser tests passed. |
| Secret hygiene and documentation — 15 points | Blank tracked example, ignored local configuration/private fixtures, Docker context exclusion, exact-value client/file checks, and a separate Git-history secret scan. |

## Files

- [ER diagram](docs/lab5/ERD.md)
- [Configuration notes](docs/lab5/CONFIGURATION.md)
- [RLS test matrix](docs/lab5/TEST_MATRIX.md)
- [AI collaboration record](docs/lab5/AI_LOG.md)
- [AI review decisions](docs/lab5/AI_REVIEW_DECISIONS.md)
- Migration: supabase/migrations/20261214010000_lab5_owner_and_inquiry_rls.sql
- Fictional seed: scripts/lab5/seed.py
- Server-only client: src/lib/lab5/database.ts
- Shared validation: src/lib/lab5/contracts.ts
- Routes: src/app/api/lab5/properties/route.ts and [id]/route.ts
- UI: src/app/lab5/page.tsx and src/components/Lab5Listings.tsx
- CI: .github/workflows/lab5-database.yml

## Access model

Public GET returns explicitly selected columns from approved listings.
It does not forward the caller's session to expand public visibility.

POST verifies the user with Supabase Auth, reads their protected profile,
requires property_owner, and assigns owner_id and draft status on the
server. Request bodies cannot assign ownership, status, IDs, or timestamps.

Owner PATCH uses the verified user's JWT and RLS, plus explicit owner and
draft/rejected filters. Owners cannot approve listings or transfer them.

Administrator PATCH verifies the user and reads profiles.role before
using the server-only service credential. A direct authenticated admin
JWT has no automatic database bypass. Service-role access bypasses RLS,
so the server authorization check is essential.

PostgREST requests use structured JSON and encoded filters with validated
UUIDs, not interpolated SQL. Unknown fields, malformed JSON, invalid
numbers, oversized bodies, and unsupported content types are rejected.

Zero affected rows map to a generic not-found/not-editable response.
Database diagnostics and credential values are not returned.

## Verified results

- Clean migration rebuild passed.
- RLS enabled on profiles, properties, sponsors, property_sponsors,
  and inquiries.
- 37 RLS checks passed, including unchanged-state verification.
- 24 application API checks passed.
- Seven browser tests passed, including actual database reads,
  loading/empty/error states, keyboard retry, invalid-data rejection,
  selected axe checks, and 375 px reflow.
- 124 existing unit/component regression tests passed.
- ESLint, TypeScript, and production build passed.
- Exact current credential/password checks found no values in the
  recorded 88 browser assets or 218 commit-eligible files.
- The final pattern-based Git-history scan is recorded separately.

## Evidence links

- [Clean rebuild](docs/evidence/lab5/schema-rebuild.json)
- [Fictional seed](docs/evidence/lab5/seed.json)
- [RLS checks](docs/evidence/lab5/rls-http.json)
- [Application API checks](docs/evidence/lab5/crud-api.json)
- [Browser tests](docs/evidence/lab5/browser-tests.txt)
- [axe results](docs/evidence/lab5/axe.json)
- [375 px screenshot](docs/evidence/lab5/ui-375px.png)
- [Unit tests](docs/evidence/lab5/unit-tests.txt)
- [Build](docs/evidence/lab5/build.txt)
- [Credential isolation](docs/evidence/lab5/secret-hygiene.json)
- [Final secret scan](docs/evidence/lab5/secrets-scan.json)

## Reproduction

Run the following in order from the repository root:

1. npm ci
2. python3 scripts/lab5/start-local.py
3. python3 scripts/lab5/verify-rebuild.py
4. python3 scripts/lab5/wait-ready.py
5. python3 scripts/lab5/seed.py
6. python3 scripts/lab5/verify-rls.py
7. npm run build
8. In a separate terminal: npm run dev:lab5
9. python3 scripts/lab5/wait-ready.py --app
10. python3 scripts/lab5/verify-api.py
11. CI=true npx playwright test --config=playwright.lab5.config.ts
12. python3 scripts/lab5/verify-secret-hygiene.py

The rebuild command resets the isolated local Lab 5 database. Seed again
after resetting it. Never substitute a hosted connection into these
local-only helpers.

## Demonstration and limitations

Open forwarded port 3002 and visit /lab5 while dev:lab5 is running.
This is a local development demonstration, not a persistent hosted URL.
Keep Supabase development ports and credentials private.

The UI demonstrates approved reads; authenticated creation and editing
are demonstrated through the API tests. No browser login/editor is claimed.

Property deletion cascades inquiries and associations, while owner
profile deletion is restricted while properties exist. These are declared
schema behaviors, not separately executed cascade tests in this evidence.
Administrative lifecycle changes must account for those consequences.

Automated accessibility checks and one viewport do not establish full
WCAG compliance. CI results must be confirmed on the pull request.
The optional audit_events extension is not implemented.

## Individual contribution

Citlaly Juarez inspected AI reviews, selected and revised the migration,
configured the local development environment, integrated the routes/UI,
executed verification, investigated failures, and prepared evidence.
Implementation was AI-assisted; review suggestions and rejected claims
are documented in the collaboration record.
