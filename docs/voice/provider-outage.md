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

These are locally verified fallback components, not a completed
provider-outage integration.

Remaining:
- Connect recovery to an actual upstream failure or carrier fallback.
- Verify controlled provider HTTP 500/503 triggers.
- Make audio and callbacks reachable by Twilio; a protected Preview
  deployment is not automatically accessible to carrier requests.
- Configure the canonical public origin for the target deployment.
- Verify telephone playback and completed voicemail capture.
- Verify recovery after an in-progress AI call fails.

The current main Twilio handler still does not connect to Vapi.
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
