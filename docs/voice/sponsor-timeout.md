# Sponsor tool timeout — partial verification

## Code references

Implementation commit: bf38f5c.

- src/lib/voice/sponsor-timeout.ts → withSponsorTimeout
  Enforces a 2500 ms budget and aborts the supplied signal.
- src/lib/voice/supabase-sponsors.ts → getVoiceSponsors
  Queries linked active sponsors for an approved UUID property.
- src/app/api/tools/sponsor/route.ts → POST
  Requires bearer authentication and returns HTTP 504 on timeout.
- src/app/api/tools/sponsor/route.test.ts
  Test: returns 504, aborts the query, and logs the 2500 ms timeout.

## Automated failure injection

The database mock returns a promise that never settles.
The test clock advances 2500 ms.

Verified output:
- HTTP 504.
- code: SPONSOR_TIMEOUT.
- sponsors: null.
- message: Sponsor information is temporarily unavailable.
- Database request signal is aborted.
- Log event: voice.sponsor.timeout, timeout_ms: 2500.

The production build and all 51 unit tests passed.

## Live read-only verification

Script: scripts/verify-voice-sponsors.mjs.
Timestamp: 2026-11-28T09:56:01.618Z.
Target: local production server, port 3001, with real Supabase.

Observed:
- Missing authorization returned HTTP 401.
- Supabase relationship query succeeded.
- Authenticated endpoint returned HTTP 200 matching database results.
- Approved property: a6100000-0000-4000-8000-000000000001.
- Active linked sponsor count: 1.
- No database rows changed.

## Remaining verification

The timeout was injected in automated tests, not the live database.
Vapi tool attachment and caller continuation after a sponsor timeout
remain unverified. This document does not establish complete row 3 recovery.

## Controlled live verification — December 1, 2026

This verification supersedes the earlier pending status for spoken
timeout recovery in a Vapi web call.

### Implementation and trigger

Implementation commit: `6f14e53`.

- `src/lib/voice/sponsor-lab-fetch.ts`: `delayedSponsorFetch`.
- `src/app/api/tools/sponsor/route.ts`: authenticated POST handler,
  preview-only injection gates, and timeout recovery response.
- `src/lib/voice/sponsor-timeout.ts`: `withSponsorTimeout`,
  with a 2500 ms deadline.

The controlled trigger required all four conditions:
Preview environment, `VOICE_SPONSOR_TIMEOUT_LAB=enabled`,
`x-voice-lab-scenario: sponsor-timeout`, and the approved test
property UUID ending in `0001`.

This injected a 3000 ms transport delay before contacting Supabase.
It did not slow the actual database or modify database records.

### Observed recovery

Times below are Pacific Time on December 1, 2026.

- 20:02:06.50: Vercel logged `voice.sponsor.lab_delay_enabled`,
  with `delay_ms: 3000`.
- 20:02:09.01: Vercel logged `voice.sponsor.timeout`,
  with `timeout_ms: 2500`.
- 20:02:09: Nia said sponsor information was temporarily unavailable
  and offered continued help with general leasing questions.
- 20:02:15: Caller asked for demonstration office hours.
- 20:02:19: Nia correctly answered Monday through Friday,
  9:00 AM to 5:00 PM Pacific Time.

The backend event and spoken continuation were observed.
HTTP 504 and its JSON body were verified by automated tests;
the live screenshots did not display the HTTP status.

### Restoration and scope

After cleanup and a Preview redeployment, a web call at 20:28
using assistant v6 successfully invoked `get_property_sponsors`.
Nia again answered "Demo Neighborhood Partners."

Build, lint, and all 57 tests passed before deployment.

Verified: controlled transport timeout, backend timeout logging,
spoken fallback, continued general assistance, and normal lookup
after cleanup.

Not established by this test: a naturally slow Supabase query,
continued delivery of property-specific listing details, or the
integrated Next.js/Twilio telephone path.
