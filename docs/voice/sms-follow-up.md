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

- All 17 sender tests passed using simulated transport.
- All 131 project tests passed.
- Production build, TypeScript, lint, and diff checks passed.
- No real SMS messages were sent.

## Remaining work

- Obtain a verified transfer-failure outcome and caller identity.
- Connect that verified outcome to the sender.
- Add persistent duplicate-message protection before enabling it.
- Handle ambiguous outcomes after timeouts without blindly resending.
- Verify actual delivery and handling of replies.

The supplied call ID and outcome are inputs, not independent proof of
call ownership or transfer failure. The sender is not exposed through
an endpoint and is not connected to Vapi events.

The inspected Twilio trial supports predefined message templates rather
than this custom body. Live custom-message recovery remains blocked.

Source:
https://www.twilio.com/docs/usage/trials
