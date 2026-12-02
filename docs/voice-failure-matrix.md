# Voice failure matrix — work in progress

## Evidence scope

Verified on November 28, 2026 using the local production server
on port 3001 and the real Supabase project.

The routing verification script sent signed synthetic HTTP requests.
It did not place a telephone call or start a Vapi assistant.

Source references are pinned to commit `0ea43fffa9ca9b7a4b792dfcd57cb5e970892db8`.
Reproduction script: `scripts/verify-voice-routing.mjs`.

## Failure matrix

| Failure domain | Concrete trigger / payload | Codebase defense | Observed HTTP / telephony output | Caller experience / fallback |
| --- | --- | --- | --- | --- |
| 1. Routing failure | Signed POST with synthetic `To=+15555550100`; database lookup confirmed no mapping | [route.ts → POST](https://github.com/cjuare25/neighborhood-listing-platform/blob/0ea43fffa9ca9b7a4b792dfcd57cb5e970892db8/src/app/api/voice/twilio/route.ts#L54); [routing.ts → resolveVoiceListing](https://github.com/cjuare25/neighborhood-listing-platform/blob/0ea43fffa9ca9b7a4b792dfcd57cb5e970892db8/src/lib/voice/routing.ts#L13); [routing.ts → buildUnmappedListingTwiml](https://github.com/cjuare25/neighborhood-listing-platform/blob/0ea43fffa9ca9b7a4b792dfcd57cb5e970892db8/src/lib/voice/routing.ts#L30) | Verified HTTP 200, text/xml, general agency Say followed by Hangup; no Dial or Connect | Generated instructions explain that no active property was found and direct the caller to the website. Telephone playback remains unverified. |
| 2. Transcription ambiguity | Telephone caller expresses uncertainty about the street name | [TA-01 prompt rule; tested with Vapi v7](voice/transcription-ambiguity.md#configured-rule) | Nia requested spelling, read back Maple Street, received confirmation, and asked for the ZIP code | Browser and Vapi telephone clarification verified. Numeric confidence threshold, property lookup, and Next.js/Twilio integration remain unverified. |
| 3. Sponsor timeout | Preview-only injected Supabase transport delay exceeds 2500 ms | [Code references and live evidence](voice/sponsor-timeout.md#controlled-live-verification--december-1-2026) | Backend logged voice.sponsor.timeout; Nia spoke the fallback and continued with correct demonstration office hours | Controlled Vapi web-call recovery verified December 1; normal lookup restored. HTTP 504 verified in tests. Property-specific continuation and Next.js/Twilio path remain unverified. |
| 4. Duplicate callback | Resend the same signed synthetic CallSid | [POST → duplicate-key/replay branch](https://github.com/cjuare25/neighborhood-listing-platform/blob/0ea43fffa9ca9b7a4b792dfcd57cb5e970892db8/src/app/api/voice/twilio/route.ts#L191) | Verified HTTP 200 with identical TwiML and exactly one stored receipt | Cached response verified. Prevention of duplicate assistant streams remains unverified because Vapi is not connected. |
| 5. Unavailable human | Telephone caller requests a leasing agent; destination reportedly rings | [transfer_call_tool v4: transferAssistant and fallbackPlan](voice/transfer-recovery.md#configuration-reference) | December 2 inbound call: transfer attempted; Nia returned with the fallback and answered demonstration office hours correctly | Telephone recovery and continued assistance verified. Exact no-answer/voicemail/cancellation outcome, busy status, SMS, and Next.js/Twilio integration remain unverified. |
| 6. Recording refusal | Caller requests no recording during a Vapi telephone call | [Vapi v7 NR-02, handoff_tool, destination v3 NR-01](voice/recording-refusal.md#configuration-reference) | December 2 telephone handoff succeeded; destination disclosed text retention and continued with correct office hours | Playback excluded the acknowledgment and office-hours conversation. Earlier audio and text remain retained; exact cutoff timing and Next.js/Twilio integration remain unverified. |
| 7. Provider outage | Actual provider HTTP 500/503 trigger remains unconnected | [Fallback builders, signed callbacks, and prerecorded WAV](voice/provider-outage.md#code-references) | 31 component tests pass; offline Play and consent-gated Record instructions verified locally | Components prepared only. Live failure routing, telephone playback, and voicemail capture unverified; trial Record/Stream restrictions remain. |

## Observed routing verification

Verification timestamp: `2026-11-28T08:24:50.931Z`.

- Synthetic number had no database mapping.
- Unmapped-number response: HTTP 200 with recovery TwiML.
- Duplicate CallSid returned identical TwiML with one stored receipt.
- Synthetic receipt cleanup completed.
- Response SHA-256:
  `f4ba149393a037fa39b4166351ad83537b5b3a7f8066e9241445b36ce2958f65`.

Recovery output:

```xml
<?xml version="1.0" encoding="UTF-8"?><Response><Say>Thank you for calling Neighborhood Listing Platform. We could not find an active property for this number. Please visit our website to browse available homes. Goodbye.</Say><Hangup/></Response>
```

## Database and deployment notes

- Current properties use UUID IDs and `status = 'approved'`.
- Migration `20261128060000_create_voice_number_routes.sql` was applied
  through the guarded manual GitHub Actions job.
- Earlier production endpoint inspection returned HTTP 404.
- The new voice implementation has not yet been merged or verified
  on the production telephone path.
- Keep PR #12 as a draft while the remaining cases are implemented.

## Provider-outage verification blocker

Inspection on December 1, 2026 confirmed that the current
`src/app/api/voice/twilio/route.ts` does not contact Vapi:
mapped calls receive a property greeting followed by Hangup.

Twilio's current trial documentation lists Record and Stream
among blocked TwiML verbs. Therefore, the inspected trial setup
cannot establish live voicemail capture or a Twilio Media Streams
connection to Vapi.

The existing storage-error Say/Hangup response does not establish
provider-500/503 recovery, prerecorded offline playback, or voicemail.
Scenario 7 integration remains unimplemented and live verification remains blocked. Locally tested fallback components are now documented in docs/voice/provider-outage.md.

Source:
https://www.twilio.com/docs/usage/trials/try-out-voice#blocked-verbs
