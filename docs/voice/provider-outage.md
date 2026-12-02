# Provider-outage fallback components

## Code references

- `src/lib/voice/outage-fallback.ts`:
  `buildProviderOutageTwiml`, `buildVoicemailConsentTwiml`,
  and `buildVoicemailCompleteTwiml`.
- `src/lib/voice/twilio-callback.ts`: `verifyTwilioCallback`.
- `src/app/api/voice/twilio/recovery/[step]/route.ts`: POST handler.
- `src/lib/voice/outage-fallback.test.ts`: TwiML generation tests.
- `src/app/api/voice/twilio/recovery/recovery.test.ts`:
  signed callback and recording-gate tests.

## Prepared behavior

The fallback callback returns prerecorded audio playback instructions.

Voicemail defaults to disabled. Only when
`VOICE_VOICEMAIL_ENABLED=enabled` does the fallback offer a
recorded voicemail after explicit keypad consent.

Pressing 1 permits a recording of at most 60 seconds.
Refusal, missing consent, or a disabled recording gate produces
no Record instruction. Automatic voicemail transcription is disabled.

Callbacks validate Twilio signatures against their canonical HTTPS
URLs, derived from the origin of `TWILIO_VOICE_WEBHOOK_URL`.
They reject invalid signatures, duplicate fields, and invalid CallSids.
They do not depend on Supabase or make AI-provider requests.

The completion callback says thank you and hangs up.
It does not independently verify recording storage or delivery.

## Prerecorded asset

File: `public/voice/provider-unavailable.wav`

Message:
"Our automated leasing assistant is temporarily unavailable.
You can visit our website for property information."

Generated locally with macOS speech tools.
Verified format: mono, 16-bit PCM, 16000 Hz.
Duration: 6.52 seconds.

SHA-256:
`b98df475c21733c9a348bfc64088fc5edfa9136b6bb86455a34a2e0740f08c9b`

## Verification and remaining work

On December 1, 2026:
- 31 targeted tests passed.
- All 88 project tests passed.
- Production build, TypeScript, lint, and diff checks passed.

Fallback components and gated startup integration are locally tested.
Live provider-outage recovery remains unverified.

Remaining:
- Verify the gated startup-failure path with a real provider and carrier.
- Verify real-provider HTTP 500/503 triggers; mocked responses are tested.
- Make audio and callbacks reachable by Twilio; a protected Preview
  deployment is not automatically accessible to carrier requests.
- Configure the canonical public origin for the target deployment.
- Verify telephone playback and completed voicemail capture.
- Verify recovery after an in-progress AI call fails.

The main Twilio handler attempts Vapi only when
`VOICE_VAPI_ENABLED=enabled`. Leave this setting unset on the trial.
The inspected Twilio trial blocks Record and Stream.
Leave `VOICE_VOICEMAIL_ENABLED` unset on that trial setup.

Source:
https://www.twilio.com/docs/usage/trials/try-out-voice#blocked-verbs

## Local HTTP verification

Verified against the running local Next.js server:

- Unsigned fallback POST returned HTTP 403.
- Correctly signed fallback POST returned HTTP 200 with Play instructions.
- With voicemail disabled, the response contained no Record instruction.
- The audio URL returned HTTP 200 and matched the documented SHA-256.

This verifies the local HTTP endpoint and audio delivery.
Automatic provider-failure triggering, telephone playback, and voicemail
capture remain unverified.

## Gated startup integration — December 2, 2026

The main Twilio handler now has a Vapi startup branch controlled by
VOICE_VAPI_ENABLED=enabled. The setting remains unset on the trial.

Code references:

- src/lib/voice/vapi-call.ts: bounded provider request and classified errors.
- src/lib/voice/call-receipt.ts: reservation, replay, and response completion.
- src/app/api/voice/twilio/route.ts: gated mapped-call integration.
- src/app/api/voice/twilio/route.vapi.test.ts: handler integration tests.
- supabase/migrations/20261202093000_allow_voice_receipt_response_update.sql:
  grants service_role permission to update response_twiml.

The migration has been created locally and has not been applied.

### Reservation behavior

Before requesting a provider session, the handler inserts a receipt
containing a recovery redirect. The unique CallSid determines ownership.

Only the successful reservation owner requests a provider session.
Successful connection TwiML replaces the saved recovery response.
Duplicate requests replay the saved response without repeating creation.

An overlapping duplicate can receive the recovery response while the
first request is still running. Failed or interrupted attempts are not
automatically retried. If provider creation succeeds but saving fails,
the provider session may exist while the saved response remains fallback.
This favors at-most-once creation attempts over automatic retry.

Do not delete an active reservation to force a retry.

### Startup failure recovery

Provider errors, including mocked HTTP 500 and 503 responses, produce
HTTP 200 TwiML redirecting to the signed recovery callback.

That callback produces prerecorded Play instructions. Voicemail remains
disabled unless explicitly enabled in a supported setup.

The provider deadline includes response-body reading. The handler reduces
the provider time budget when earlier database work consumes time.

### Verification scope

- All 114 project tests passed.
- Production build, TypeScript, lint, and diff checks passed.
- Tests covered startup recovery for mocked HTTP 500 and 503 responses.
- Tests exercised the signed recovery handler after the generated redirect.
- Overlapping callbacks started one provider operation in simulated storage.
- Disabled integration, unmapped numbers, and unauthorized requests did not
  contact the provider.

These tests use simulated provider and database responses.
They do not establish real database concurrency, live Vapi connectivity,
carrier redirect execution, telephone playback, or voicemail capture.

Recovery after an already-connected AI session fails remains unimplemented.
Keep VOICE_VAPI_ENABLED and VOICE_VOICEMAIL_ENABLED unset on the trial.

## Real Supabase reservation verification — December 2, 2026

Verification timestamp: 2026-12-02T09:31:08.926Z.

The existing receipt helper was exercised against the real Supabase
project using eight concurrent invocations and one random synthetic
CallSid.

Observed:

- One invocation owned the reservation.
- Exactly one simulated provider operation ran and intentionally failed.
- Seven duplicate invocations replayed the saved fallback.
- Exactly one receipt existed and contained the expected fallback.
- Synthetic receipt cleanup completed successfully.

No Vapi request was made. No caller phone numbers or transcripts were used.
The response-update migration remained unapplied.

This verifies real database reservation and fallback replay.
It does not verify successful receipt completion, live provider creation,
duplicate assistant-stream prevention, or telephone recovery.

## Real Supabase completion verification — December 2, 2026

Verification timestamp: 2026-12-02T09:34:08.110Z.

Using a new synthetic CallSid and the real receipt helper:

- The reservation was completed with a synthetic response.
- A retry replayed that completed response.
- The simulated provider operation ran exactly once.
- Exactly one stored receipt contained the completed response.
- Synthetic receipt cleanup completed successfully.

The test succeeded with existing effective service-role permissions.
The response-update migration remained unapplied.

Combined with the earlier concurrency test, this verifies real database
reservation, fallback replay, response completion, and completed-response
replay. No Vapi call was made, and no caller data was used.

Live provider creation, duplicate assistant-stream prevention, and
telephone execution of the gated integration remain unverified.
