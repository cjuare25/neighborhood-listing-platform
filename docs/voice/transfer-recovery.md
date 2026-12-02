# Human-transfer recovery — partial verification

## Configuration reference

Vapi tool: transfer_call_tool, version v4.
Defense: destinations[].transferPlan
- mode: warm-transfer-experimental
- transferAssistant.model.messages: operator acceptance/cancellation rules
- fallbackPlan.endCallEnabled: false
- fallbackPlan.message: spoken connection-failure message

## Actual test

November 28, 2026, approximately 01:14–01:15 Pacific Time.
Inbound call to the Vapi-provided number.
Main assistant: Neighborhood Leasing Assistant v5.

Trigger:
Caller requested a human. The destination returned an automated prompt:
"Please enter your password. Then press pound."

Observed evidence:
- At 01:15:12.745, the transfer assistant's model request contained
  that automated prompt as its latest user message.
- At 01:15:13.253, Vapi logged call.transferCancelled.
- Nia returned and said:
  "I couldn't connect you to the leasing team. I'm still here to help
  with general questions. You can also visit our website."
- Caller asked for demonstration office hours.
- Nia correctly answered Monday through Friday, 9 a.m.–5 p.m. Pacific.
- Displayed ended reason:
  "Customer ended call after warm transfer attempt"

## Scope and remaining work

Verified: automated-destination transfer cancellation, spoken fallback,
and continued caller conversation on the Vapi telephone path.

Not established: carrier busy/no-answer status, voicemail classification,
SMS follow-up, or integration with the Next.js Twilio webhook.

The caller and configured transfer destination matched in the inspected
configuration. Use a separate caller line for the next controlled test.
No passwords, caller phone numbers, or credentials are included here.

## SMS trial limitation

The inspected Twilio SMS console permits predefined templates.
Its API example uses To, From, and Body=sms_appointment_reminders.

This appointment template does not provide the required
agent-unavailable follow-up. Custom SMS recovery remains unimplemented
and delivery remains unverified. No credentials are recorded here.

## Telephone recovery verification — December 2, 2026

At approximately 00:22 Pacific Time, an inbound telephone call used
Neighborhood Leasing Assistant v7 and transfer_call_tool v4.
The displayed call duration was 38 seconds.

Observed evidence:

- Caller requested a leasing agent.
- The transfer tool was invoked at approximately 00:22:38.
- The tester reported that the destination phone rang.
- Nia returned with the configured connection-failure fallback
  at approximately 00:22:50.
- Caller then asked for demonstration office hours.
- Nia correctly answered Monday through Friday,
  9:00 AM to 5:00 PM Pacific Time.
- The assistant sequence showed the main assistant, transfer assistant,
  and main assistant again.
- The displayed ended reason was
  "Customer ended call after warm transfer attempt".

This establishes attempted telephone transfer, reported destination
ringing, spoken fallback, and continued assistance.

The supplied evidence does not distinguish carrier no-answer,
voicemail, or transfer-assistant cancellation.
Busy status, SMS follow-up, and Next.js/Twilio webhook integration
remain unverified.

An earlier browser-call attempt ended with Transfer Failed.
It is not evidence of an unanswered telephone destination.

## Locally prepared SMS sender

A disabled-by-default sender now requires submission reservation.
Its 23 sender tests and 10 receipt tests passed with simulated dependencies.
Automatic transfer-failure triggering, real database verification,
actual delivery, and handling of replies remain unfinished.
The SMS receipt migration remains unapplied.

See [SMS follow-up scope](sms-follow-up.md).
