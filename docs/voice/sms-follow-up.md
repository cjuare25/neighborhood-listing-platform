# Agent-unavailable SMS follow-up — prepared only

## Code references

- src/lib/voice/agent-unavailable-sms.ts
- src/lib/voice/agent-unavailable-sms.test.ts

## Prepared behavior

The sender defaults to disabled.
Leave VOICE_SMS_ENABLED unset on the inspected trial setup.

When explicitly enabled, it accepts busy, no-answer, or voicemail outcomes.
Forwarding, connected, and unknown outcomes produce no message.

The planned message is:

"Neighborhood Listing Platform: Our leasing agent is unavailable.
Please text us here for assistance."

The sender uses server-configured TWILIO_ACCOUNT_SID,
TWILIO_AUTH_TOKEN, and TWILIO_SMS_FROM values.

It validates input and provider response fields, bounds the request
and response-body reading to 2500 ms, and does not automatically retry.
Errors use generic messages without raw provider diagnostics.

A successful API response is reported as accepted with its provider status.
Acceptance or queuing is not proof of delivery.

## Local verification — December 2, 2026

- All 23 sender tests and 10 receipt tests passed using simulated dependencies.
- All 147 project tests passed.
- Production build, TypeScript, lint, and diff checks passed.
- No real SMS messages were sent.

## Remaining work

- Obtain a verified transfer-failure outcome and caller identity.
- Connect that verified outcome to the sender.
- Review the SMS receipt migration and verify reservation behavior against a real database before enabling it.
- Handle ambiguous outcomes after timeouts without blindly resending.
- Verify actual delivery and handling of replies.

The supplied call ID and outcome are inputs, not independent proof of
call ownership or transfer failure. The sender is not exposed through
an endpoint and is not connected to Vapi events.

The inspected Twilio trial supports predefined message templates rather
than this custom body. Live custom-message recovery remains blocked.

Source:
https://www.twilio.com/docs/usage/trials

## Persistent submission reservation — December 2, 2026

Additional code references:

- src/lib/voice/agent-sms-receipt.ts
- src/lib/voice/agent-sms-receipt.test.ts
- supabase/migrations/20261202100000_create_voice_sms_receipts.sql

The sender now requires a receipt store before an enabled, eligible request
can submit a message. Disabled or ineligible requests do not reserve a receipt.

The proposed table uses a unique Vapi call ID to reserve one submission
attempt per call. It stores submission status and an optional message SID,
without phone numbers, message bodies, or transcripts.

Only the reservation owner submits the message. Repeated and overlapping
invocations return duplicate without resubmitting.

Provider failures or uncertain outcomes retain an unconfirmed or reserved
receipt. Failure to save API acceptance also prevents automatic resubmission.
A previously accepted record is not downgraded after a lost database
acknowledgment.

The 33 targeted tests cover the sender and reservation helper together.
Storage and Twilio responses are simulated; no SMS was sent.

The migration remains unapplied. Real database behavior, automatic
transfer-failure triggering, delivery, and handling of replies remain
unverified. Leave VOICE_SMS_ENABLED unset.

Do not delete an active or uncertain reservation to force a retry.
API acceptance is not proof of delivery.
