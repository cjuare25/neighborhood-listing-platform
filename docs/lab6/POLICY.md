# Lab 6 Contextual Sponsor Policy

## Eligibility

A candidate must:
- Have APPROVED campaign status.
- Have both an active sponsor and an active campaign.
- Match the requested placement.
- Satisfy start <= injected current time < end.
- Match the property's exact five-digit ZIP, or a documented nearby
  ZIP whose positive distance is within the campaign radius.
- Have an HTTPS destination on its explicitly approved hostname.

Unknown fields, malformed records, invalid dates, duplicate nearby
ZIP scopes, and unsafe destinations are rejected.

Duplicate valid campaign IDs are excluded rather than choosing a
conflicting record according to input order.

## Deterministic ranking

1. Highest priority.
2. Exact ZIP before nearby, when priorities tie.
3. Shortest distance.
4. Campaign UUID in ascending character order.

The selector receives time explicitly. It uses no random source,
caller identity, browser fingerprint, or impression counter.

A higher-priority nearby campaign can outrank a lower-priority exact
campaign. Priority is an explicit administrative rule.

Stable ID ordering does not promise equal campaign delivery.
Weighted rotation is outside this implementation's current scope.

## Geography

ZIPs are format-validated strings, preserving leading zeros.
A valid format does not establish that a ZIP exists.

Reference mode accepts nearby distances labeled approved_reference.
The label requires trustworthy administrative data provenance;
the selector does not independently verify a geographic dataset.

Synthetic distances are accepted only in synthetic_demo mode.
Classroom fixtures will be labeled fictional and will not represent
measured Pasadena ZIP distances or actual neighborhood boundaries.

## Disclosure and fallback

Every rendered partner placement must include adjacent Sponsored or
Local Partner disclosure. Fictional placements must also say they
are demonstrations.

No match produces a house message, without an external sponsor link.
A database failure must not be represented as a measured no-match result.

## Destination handling

The first-hop destination must use HTTPS and exactly match the approved
hostname. Embedded credentials, raw IPs, local hostnames, nondefault
ports, fragments, whitespace, and backslashes are rejected.

The redirect route must retrieve and revalidate the approved record.
It must not accept an arbitrary destination URL from the request.

This validates the configured first hop; it does not certify the
behavior of an external site's later redirects.

## Privacy and telemetry

Selection uses property geography, placement, campaign eligibility,
and documented ranking only. No sensitive traits or individualized
housing eligibility are inferred.

Class telemetry will contain sponsor/campaign identifiers, placement,
server timestamp, and coarse property-page context. It must not store
IP addresses, caller identity, user-agent fingerprints, or transcripts.
Any event deduplication identifier must describe a placement event,
not a persistent visitor identity.

This document states the implementation policy. Integration and
telemetry verification will be recorded as those features are completed.
