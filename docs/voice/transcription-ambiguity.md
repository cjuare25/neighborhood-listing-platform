# Transcription ambiguity — TA-01

Configuration: Neighborhood Leasing Assistant, Vapi version v5.
Location: appended to the assistant system prompt.

## Configured rule

If a street name is garbled, incomplete, or could reasonably refer
to more than one street, do not guess the address or invent a match.

Ask one focused question:
"Could you spell the street name, please?"

Wait for the caller's answer. Read back your understanding and ask
for confirmation before using the street name in a property lookup.

If an actual transcription-confidence value is supplied and is below
0.45, treat that transcription as uncertain. Never invent a confidence
score or claim that a score was supplied when it was not.

If the street remains unclear after one clarification attempt, explain
that you cannot identify the property reliably and offer human help.
Follow the existing escalation and transfer rules if the caller
requests a human. Never claim a transfer succeeded without confirmation.

## Observed browser-call test

Date: November 28, 2026.
Evidence: Screenshot 2026-11-28 at 12.50.21 AM.png.

The transcript captured the opening as:
"I'm looking for a rental. But I'm not sure whether the street is
Maple or Maple."

Observed sequence:
1. Nia asked: "Could you spell the street name, please?"
2. Caller answered: "M-A-P-L-E."
3. Nia read back Maple Street and asked whether that was correct.
4. Caller answered: "Yes."
5. Nia continued by asking how many bedrooms were needed.

Result: spelling clarification and confirmation passed.

Scope: Vapi browser call only. No numeric STT-confidence score was
observed. This does not verify the below-0.45 threshold, a property
lookup, or the integrated Twilio telephone path.

## Observed telephone test — December 2, 2026

An inbound call at approximately 00:58 Pacific Time used
Neighborhood Leasing Assistant v7. The displayed duration was 35 seconds.

The transcript captured the caller expressing uncertainty:
"I'm asking about a property on Maple or maybe Maple Street.
I'm not sure."

Observed sequence:

1. Nia requested that the caller spell the street name.
2. Caller answered "M-A-P-L-E."
3. Nia read back Maple Street and asked for confirmation.
4. Caller answered "Yes, that's correct."
5. Nia acknowledged the confirmation and requested the property's ZIP code.

Result: spelling clarification, readback, confirmation, and continued
conversation verified on the Vapi telephone path.

The transcript normalized both alternatives to Maple.
This demonstrates recovery from expressed uncertainty.
It does not establish a measured STT-confidence value below 0.45,
a successful property lookup, or Next.js/Twilio webhook integration.

The rule was originally documented in v5; this telephone test used v7.
The earlier browser-test scope above applies to that earlier test.
