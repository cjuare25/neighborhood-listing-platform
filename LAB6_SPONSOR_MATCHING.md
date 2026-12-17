# Lab 6: Contextual Sponsor Matching Engine

Author: Citlaly Juarez

Branch: feature/contextual-sponsors

## Implementation and scope

This demonstration extends the project's Supabase UUID models:
properties and sponsors. It does not use the separate integer-ID
Docker analytics tables.

| Table | Purpose |
| --- | --- |
| contextual_property_areas | Property ZIP and reference/demo geography mode |
| contextual_sponsor_campaigns | Approval, activity, placement, dates, priority, approved destination |
| contextual_campaign_zip_scopes | Documented nearby ZIP distances and their source |
| contextual_sponsor_events | Minimal impression/click events |

All four tables enable RLS and deny direct anonymous and authenticated
client access. Only trusted server code can call the two new database
functions. Service credentials remain in server-only modules.

## Eligibility and deterministic ranking

A campaign must be APPROVED, active, attached to an active sponsor,
appropriate for the placement, and within its start-inclusive,
end-exclusive date window. Its destination must pass the approved-host
URL validator.

Approval is recorded on the campaign because the existing sponsors
model has an active_status field rather than an approval-status field.

Geography must match the property's exact five-digit ZIP or a stored
nearby ZIP within the campaign radius. ZIPs remain strings to preserve
leading zeros. Format validation does not establish that a ZIP exists.

Ranking order:
1. Higher campaign priority.
2. Exact ZIP before nearby, when priority ties.
3. Shorter stored nearby distance.
4. Lexically smaller canonical campaign UUID.

This uses no randomness or visitor identity. A higher-priority nearby
campaign can outrank a lower-priority exact campaign. Stable ordering
does not promise equal campaign exposure.

Schema-invalid candidates are excluded. Duplicate schema-valid
campaign IDs are excluded. Storage primary keys prevent duplicate
campaign records in the implemented query.

## Geography and housing safeguards

The selector receives property context, not caller or visitor identity.
It does not infer sensitive traits, use fingerprints, or join user/call
records. Sponsor matching does not alter listing availability, access,
price, or listing ranking.

Nearby distances in this submission are synthetic fixtures, explicitly
tagged synthetic_fixture and allowed only in synthetic_demo mode.
They are not measured distances between actual ZIPs. Reference mode
requires approved_reference rows; that label represents an
administrative data-source attestation, not independent verification.

## Query and error behavior

Migration 20261217020000_contextual_sponsor_query.sql contains the
actual eligibility query. It selects explicit output fields and excludes
internal_notes. The server passes candidates through the pure
selectSponsor function before returning a public response.

A valid empty candidate result produces a house message. Missing
property context returns 404. Database/network or response-shape
failures return safe errors rather than being counted as no-match.

## Disclosure and redirect

Every matched placement displays Sponsored. Fictional placements also
display Demonstration sponsor. Synthetic nearby distances have an
additional visible explanation. No-match displays a house message.

The click route accepts a signed placement receipt, not a destination
URL. Receipts expire after ten minutes. The route re-fetches the current
selection and rejects paused, expired, unapproved, changed-winner, and
unsafe-destination placements.

Successful redirects use HTTP 302, no-store, and no-referrer.
Links use rel="sponsored noopener noreferrer". HEAD does not record clicks.

URL rules require HTTPS and an exact approved hostname, with no
credentials, raw whitespace, fragment delimiters, non-default ports,
or backslashes. A conservative suffix blocklist is additional policy;
it is not complete DNS classification. Validation covers the stored
first-hop destination, not later redirects operated by another site.

## Telemetry restraint and limitations

Events contain campaign/sponsor IDs, placement, database-generated
timestamp, coarse ZIP, match kind, geography mode/source, and a
per-placement receipt UUID.

No IP, user-agent, cookie, caller ID, user ID, session identifier,
fingerprint, or transcript is stored by these event routes.
Receipts identify placements, not people.

The composite receipt/event-type key deduplicates retries. An impression
means a render acknowledgement, not verified viewability or human reach.
A click means a validated redirect request, not verified human intent.

Demo events are explicitly tagged synthetic_demo and must be excluded
from live commercial reporting. The API verifier removes its temporary
events. Browser demonstration events can remain in the isolated local
database. No automatic retention scheduler is implemented.

Event-write failure prevents the click redirect in this implementation;
impression delivery is best effort and does not block sponsor display.

## Three predictable properties

| Fictional property ZIP | Outcome |
| --- | --- |
| 91101 | Exact ZIP partner |
| 91104 | Nearby partner using a synthetic 1.5-mile fixture |
| 99999 | House message |

Open /lab6 through forwarded port 3002. Property identifiers are recorded
in docs/evidence/lab6/fixtures.json. The page uses fictional records and
example.com demonstration destinations.

## Verification

| Evidence | Result |
| --- | --- |
| Full unit/component suite | 177 passed |
| Lab 6 selector/receipt tests within that suite | 53 passed |
| Real HTTP/PostgreSQL integration | 22 checks passed |
| Browser tests | 7 passed |
| Selected automated axe checks | Zero violations |
| Client table/function privileges | Denied as expected |
| Dependency audit | Zero reported vulnerabilities |
| Lint and production build | Passed |
| Credential isolation and Git history/file secret scans | Passed; zero findings |

Browser payload inspection mocks impression delivery. Real database
recording and deduplication are verified separately by the HTTP tests.
Automated accessibility results do not establish complete WCAG or
screen-reader compatibility.

## Query performance decision

EXPLAIN ANALYZE with BUFFERS was run on the actual query body under
service_role using the three small fictional fixtures.

| Example | Planning ms | Execution ms |
| --- | --- | --- |
| exact | 17.837 | 0.393 |
| nearby | 1.962 | 0.572 |
| house | 2.082 | 0.392 |

These are local measurements, not throughput or production SLA claims.
Only constraint-backed indexes were introduced: primary keys and the
campaign/sponsor uniqueness needed by the event foreign key.
No additional performance indexes are justified by this tiny dataset.
Reassess with representative row counts and workload before scaling.

## Reproduction

1. npm ci
2. python3 scripts/lab5/start-local.py
3. python3 scripts/lab5/wait-ready.py
4. python3 scripts/lab5/seed.py
5. python3 scripts/lab6/seed.py
6. python3 scripts/lab6/verify-database.py
7. npm run dev:lab6 in a separate terminal
8. python3 scripts/lab5/wait-ready.py --app
9. python3 scripts/lab6/verify-api.py
10. npx playwright test --config=playwright.lab6.config.ts
11. npm test, npm run lint, and npm run build

The Lab 6 dev launcher uses Webpack after a reproducible Turbopack
Fast Refresh reload loop aborted browser requests in this Codespace.
The production build still uses the project's normal Next.js build.

Do not run the older Lab 5 browser/API fixture-count assertions after
adding the three Lab 6 approved properties without isolating or
restoring those fixtures. Each CI job uses its own fresh database.

## AI collaboration and contribution

See docs/lab6/AI_LOG.md, AI_PROMPT.md, CHATGPT_INITIAL_REVIEW.md,
and GEMINI_REVIEW_BUNDLE.md.

Citlaly Juarez ran the commands, applied local migrations, seeded
fictional data, executed and inspected tests, and assembled the evidence
with AI assistance. ChatGPT proposed implementation and debugging
changes. Gemini supplied a static adversarial review.

The Lab 6 CI workflow is .github/workflows/lab6-sponsors.yml.
PR checks and any additional manual review remain pending until run.

## Production-mode CI verification

Development-server CI runs produced varying browser assertion timeouts.
The underlying cause was not established from those logs.

CI now starts the built standalone production server using
npm run start:lab6. Local verification on port 3003 passed all 22
HTTP/PostgreSQL checks and all seven browser tests. Test assertions
and sponsor eligibility rules were preserved.

The launcher loads ignored server configuration at runtime and copies
the required static/public assets into the standalone directory.
CI retains browser failure diagnostics if a subsequent run fails.

The local class configuration remains isolated from hosted deployment.
The updated CI result is pending at the time of this note.
