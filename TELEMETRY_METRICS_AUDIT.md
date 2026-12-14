# Telemetry Pipeline & Decision-Support Metrics Audit

Author: Citlaly Juarez

Branch: lab/telemetry-metrics-audit

## 1. Actual project models and scope

This audit distinguishes schema definitions in the repository from
a verified hosted deployment. No hosted schema introspection or real
customer telemetry was performed.

| Model | Actual repository definition and audit implication |
| --- | --- |
| Supabase properties | The October 29 migration creates UUID id, owner_id, address, price, bedrooms, bathrooms, square_feet, status, and created_at. Earlier numeric-ID properties, including their city/ZIP fields, are archived in exam_legacy. |
| Supabase sponsors | The later schema uses UUID id, name, tier, active_status, and created_at. It does not define sponsor-to-user membership. |
| Supabase inquiries | UUID id, property_id, inquirer_email, message, and created_at. No session ID, source view ID, or idempotency key exists. |
| Supabase profiles | Actual roles are admin, property_owner, sponsor, and public. Assignment examples such as sponsor_client are conceptual aliases, not existing database roles. |
| voice_webhook_receipts | call_sid primary key, response_twiml, and created_at. An idempotent stored TwiML response does not establish call completion, resolution, webhook failure, or voice latency. |
| Docker properties/sponsors | Separate integer-ID demonstration catalog used by the running application. These IDs must not be joined directly to hosted UUID records. |
| Docker ad_impressions | Added by this assignment: UUID id, integer sponsor_id/property_id foreign keys, neighborhood_key, session_id, occurred_at, received_at, is_test, is_bot, and analytics_allowed. |
| Docker analytics_events | Added by this assignment: UUID id, event_name restricted to ad_clicked, impression_id foreign key, event/receipt timestamps, and exclusion flags. |
| call_logs | Not present on this branch. The call-level outcome model below is a proposed extension, not an existing source of measurements. |

Implemented: protected, read-only sponsor CTR calculation and synthetic
PostgreSQL/HTTP verification.

Not implemented: production impression/click collection, neighborhood
assignment, voice outcome collection, listing-view attribution, latency
tracing, tenant-specific analytics RLS, rollup jobs, or retention jobs.
No real business performance is reported.

## 2. Measurement conventions

All reporting windows are UTC and half-open: start <= timestamp < end.
Rates are percentages: 100 multiplied by numerator divided by denominator.
An empty denominator means undefined/no data, not successful performance
and not a measured 0%.

IDs identify measurement units; they do not prove a unique human.
No raw IP address, user-agent fingerprint, phone number, message body,
or transcript is required in the implemented CTR tables.

Exclude known bots, explicit test traffic, and analytics-disallowed
records. These flags require a trusted future collector; their presence
does not prove that classification or permission decisions are correct.

Neighborhood is a configured reporting-area key captured at impression
time. It must eventually come from a validated area/property mapping,
not IP geolocation or an invented interpretation of address text.
The fixture's Pasadena A/B areas are fictional.

## 3. Five-metric specification

Metrics 2-5 are exact proposed specifications grounded in the existing
models and identified gaps. Their proposed fields/tables do not exist
merely because they are named below.

| Metric / domain | Trigger event | Numerator and denominator | Data grain | Deduplication rule | Access role / RBAC | Retention and minimization | Operational decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Sponsor CTR by neighborhood — ad monetization | Eligible impression recorded; ad_clicked linked to impression_id | N = COUNT(DISTINCT eligible impression id) having at least one eligible linked click in the window at/after the impression. D = COUNT(DISTINCT eligible impression id) in the window. CTR = 100*N/D. | sponsor_id + neighborhood_key + UTC reporting window; daily windows support daily rollups | Producer retries reuse UUID event/impression IDs. Primary keys prevent duplicate identities. EXISTS and COUNT(DISTINCT id) collapse repeated clicks to one clicked impression. Separate genuine impressions remain separate, even within one session. | Implemented: local audit-administrator bearer credential; security_reader has SELECT only. Proposed sponsor access: existing sponsor profile role plus verified sponsor membership and tenant-scoped aggregates. No sponsor-specific RLS is claimed. | Proposed: raw impressions/clicks 30 days, daily count rollups 365 days. Current fixtures are removed immediately. No scheduled purge or rollup exists yet. | Compare eligible engagement by area and creative; investigate tracking coverage and uncertainty before changing campaign placement or spend. CTR alone does not establish profitability. |
| 2. Successful inquiry completion rate — voice efficacy | Proposed call_accepted and terminal call_outcome_recorded | D = distinct eligible inbound inquiry CallSids accepted in the start cohort. N = those calls with a verified resolved outcome, required action confirmed, and no transfer or follow-up required. Abandoned, failed, unresolved, and expired-pending calls remain in D. | CallSid per inquiry call, grouped by property_id and UTC acceptance day | One canonical call_logs row per CallSid; callback retries reuse provider event identity. Resolve status through a defined transition reducer, not callback arrival order. | Proposed: admin operational access; property_owner sees only property-linked aggregates authorized by properties.owner_id = auth.uid(). Unlinked calls remain admin-only. | Proposed: structured raw outcomes 30 days, daily count rollups 365 days. Do not copy phone numbers, transcripts, or inquiry email into metric rows. | Find listing intents the agent cannot complete; improve missing property facts, prompts, or escalation rules. |
| 3. Webhook timeout / fallback transfer rate — infrastructure | Proposed webhook_started, webhook_timed_out, and fallback_transfer_initiated | D = distinct eligible inbound CallSids with at least one recorded webhook attempt. N = distinct calls with any timeout OR any technical-failure fallback transfer. A call experiencing both contributes once. Show timeout-only and fallback-only counts alongside the union. | CallSid per call; attempt_id retained for diagnosis; grouped by webhook route/version and UTC first-attempt day | Deduplicate provider deliveries by event identity and attempts by attempt_id. COUNT(DISTINCT CallSid) prevents retries or multiple failure types inflating the call-level rate. | Proposed: admin only for raw operational events; no sponsor access. Property-owner summaries only if an authenticated property association is available. | Proposed: raw attempt/error metadata 14 days, daily counts 365 days. Keep bounded reason codes; omit request bodies and caller identifiers beyond necessary pseudonymous correlation. | Identify failing dependencies and routes; adjust capacity, retries, circuit breakers, or timeout budgets using failure causes and latency evidence. |
| 4. Property inquiry conversion rate — listing engagement | Proposed property_viewed plus server-confirmed inquiry_created | D = distinct property_id + session_id + UTC view-day units with an eligible view. N = those units attributed at least one accepted inquiry within 24 hours of an eligible view. Each inquiry is assigned once to its most recent qualifying view unit. | property_id + session_id + UTC view day, aggregated to listing/day | Reuse view/event IDs on retry. Count each property/session/day once. Deduplicate inquiry submissions using a proposed server idempotency key; attribute each accepted inquiry once. | Existing property_owner role via properties.owner_id; owner-only aggregates. Existing inquiry-owner SELECT policy is a foundation, but does not automatically secure a new telemetry table or API. | Proposed: raw pseudonymous view-to-inquiry links 30 days, daily counts 365 days. Original inquiry email/message retention needs a separate business policy; do not copy that PII into rollups. | Identify listings with views but weak inquiry completion; inspect content, availability, contact flow, and form errors. |
| 5. Voice pipeline latency SLA adherence — performance | Proposed voice_turn_started, first_audio_emitted, or turn_timed_out | D = distinct eligible response-requiring voice turns. N = turns whose measured pipeline duration is strictly <1000 ms. Exactly 1000 ms fails. Timeouts, missing completion after deadline, and invalid/missing timings do not enter N; report their counts separately. | CallSid + turn_id, grouped by pipeline/model version and UTC turn-start day | One canonical record per CallSid/turn_id. Retries are attempts within the turn, not additional successful turns. Use the first valid generated outbound audio timestamp. | Proposed: admin operational access. Property owners may receive scoped aggregate performance summaries, without raw call identifiers. | Proposed: detailed timing spans 7 days, structured turn outcomes 30 days, daily counts 365 days. No audio or transcript is needed. | Locate STT, model, TTS, and queue bottlenecks; evaluate routing, streaming, model selection, and capacity against the 1000 ms objective. |

## 4. Additional instrumentation required

### Voice completion and infrastructure

A proposed call_logs model needs a canonical CallSid, optional property
association, accepted_at, ended_at, inquiry-purpose eligibility, outcome,
required_action_confirmed, transfer/follow-up flags, and test status.
Existing voice_webhook_receipts.call_sid supplies a correlation concept,
not these outcomes.

Eligibility is assigned when an inbound call enters the inquiry service,
not only after a successful response. Finalize a reporting cohort after
a defined one-hour terminal-outcome deadline; calls still pending become
unresolved for this metric, and overdue counts remain visible.

Metric 2 is successful call-level inquiry completion. It must not be
labeled longitudinal first-call resolution: detecting repeat calls about
the same issue would require additional privacy-reviewed identity/issue
linkage and an agreed follow-up window. A provider status of completed
alone is not successful inquiry resolution.

A proposed webhook_attempts model must capture attempt_id, CallSid,
route/version, start/end times, timeout state, and bounded fallback
reason codes. Instrument the edge/handler entry before downstream work;
successful persisted receipts alone would omit failed requests.
Metric 3 excludes user-requested or ordinary business handoffs from the
technical-failure numerator. Traffic failing before any observable
CallSid needs a separate request-level availability counter.

### Listing conversion

The current inquiries schema cannot support session attribution or
idempotent submission by itself. Proposed listing_views records need
view ID, property UUID, random session ID, event time, and eligibility
flags. An accepted inquiry needs a server idempotency key plus a
privacy-reviewed session/source-view association.

Use Supabase UUID property IDs for this proposed hosted implementation;
do not join them to the Docker catalog's integer IDs.
Wait 24 hours after the view cohort closes before finalizing attributed
conversion counts. Views without inquiries stay in the denominator.

### Voice latency

A proposed voice_turns model needs CallSid, turn_id, pipeline version,
turn-start time, duration_ms, completion status, and timeout reason.

Measure from the last inbound speech frame of the utterance to the first
generated audio frame handed to the telephony transport, using one
gateway's monotonic clock or correctly correlated tracing. Include
endpointing wait, transcription, model, synthesis, and application
queues. Do not subtract unrelated wall clocks.

This measures the defined server pipeline, not the caller's audible
end-to-end PSTN delay. Use a proposed ten-second observation deadline
to classify incomplete turns as failures, rather than silently dropping
them. Report p50/p95 and instrumentation coverage with adherence.

## 5. Access-control audit

The existing Supabase profile role names are admin, property_owner,
sponsor, and public. sponsor_client, listing_realtor, and system_admin
are assignment examples, not implemented role names.

For future sponsor self-service, add verified user-to-sponsor membership
and enforce it through tenant-scoped queries/RLS before exposing any
aggregate. The current sponsor table has no user ownership relationship.
Knowing a sponsorId must never authorize access.

The implemented audit endpoint instead requires one local administrative
bearer credential. That credential permits cross-sponsor audit queries;
it is not a Supabase login, per-user RBAC, or a sponsor-facing API.
It fails closed when unconfigured or outside hardened isolated mode,
checks browser origin, binds SQL parameters, uses a read-only database
account, and returns private, no-store responses.

## 6. Retention and compliance status

The periods in the table are proposed purpose-limited policies, not
statutory requirements or implemented guarantees. analytics_allowed
records an application policy decision; it does not establish legal
compliance by itself. Random session IDs are pseudonymous, not
necessarily anonymous.

Before production collection, implement and verify scheduled deletion,
rollup access controls, credential rotation, collection notices and
permission handling, deletion-request procedures, and any applicable
legal requirements. Determine those requirements separately; this audit
does not certify compliance.

Delete click children before expired impression parents because the
implemented foreign key does not cascade. Aggregate before deletion.
Retained rollups should contain counts, not session IDs or CallSids.
Recompute rates from summed numerators/denominators; never average
neighborhood or daily percentages. Suppress small externally shared
groups under an agreed disclosure policy.

Retention, bot detection, late-arrival handling, collector coverage,
and finalization status must be surfaced as data-quality limitations.
The current endpoint accepts windows up to 31 days; that does not
guarantee raw-data availability after a future 30-day purge.

## 7. Executable query used by /api/analytics

src/app/api/analytics/route.ts imports sponsorCtrSql from
src/lib/analytics/sponsor-ctr.ts and executes the exact query below
using PostgreSQL bound parameters:

- $1: start-inclusive UTC timestamp.
- $2: end-exclusive UTC timestamp.
- $3: integer Docker sponsor ID.

Example request parameters:
start=2026-01-01&end=2026-01-02&sponsorId=1

Authorization must be supplied privately as a bearer header, never
in the URL or committed report.

```sql
WITH eligible_impressions AS (
  SELECT i.id, i.neighborhood_key, i.occurred_at
  FROM public.ad_impressions AS i
  WHERE i.sponsor_id = $3::integer
    AND i.occurred_at >= $1::timestamptz
    AND i.occurred_at < $2::timestamptz
    AND i.is_test = false
    AND i.is_bot = false
    AND i.analytics_allowed = true
),
classified_impressions AS (
  SELECT i.id, i.neighborhood_key,
    EXISTS (
      SELECT 1
      FROM public.analytics_events AS e
      WHERE e.impression_id = i.id
        AND e.event_name = 'ad_clicked'
        AND e.occurred_at >= i.occurred_at
        AND e.occurred_at >= $1::timestamptz
        AND e.occurred_at < $2::timestamptz
        AND e.is_test = false
        AND e.is_bot = false
        AND e.analytics_allowed = true
    ) AS clicked
  FROM eligible_impressions AS i
)
SELECT neighborhood_key,
  COUNT(DISTINCT id)::integer AS impressions,
  (COUNT(DISTINCT id) FILTER (WHERE clicked))::integer
    AS clicked_impressions,
  ROUND(
    100.0 * COUNT(DISTINCT id) FILTER (WHERE clicked)
    / NULLIF(COUNT(DISTINCT id), 0),
    2
  )::text AS ctr_percent
FROM classified_impressions
GROUP BY neighborhood_key
ORDER BY neighborhood_key
```

### Query interpretation and limitations

Primary keys deduplicate retried identities. The WHERE clauses exclude
ineligible traffic and constrain event timestamps; the linked EXISTS
condition and COUNT(DISTINCT id) prevent multiple click deliveries
from multiplying the numerator or denominator.

This is impression-based CTR: one clicked impression counts once.
It is not total clicks divided by impressions, unique-person CTR,
or a fixed 15-minute visitor deduplication rule.

Both impressions and clicks must occur in the requested window.
A click after the window closes is intentionally excluded, even if
its impression was near the end. received_at is stored but not used
as an as-of snapshot filter; late-arriving eligible records can revise
a historical result. No automatic finalization job is claimed.

No eligible impressions returns an empty neighborhood result rather
than a fabricated zero rate. Existing eligible impressions with zero
eligible clicks return 0.00%.

## 8. Verification evidence

- [Unit and route tests](docs/evidence/telemetry/unit-tests.txt):
  124 tests passed, including analytics authorization and validation.
- [PostgreSQL/HTTP verification](docs/evidence/telemetry/ctr-integration.json):
  missing/incorrect authorization, unapproved origin, duplicate parameters,
  read-only permissions, replayed IDs, repeated clicks, exclusions,
  time boundaries, sponsor isolation, empty results, and fixture cleanup.
- Synthetic fixture result: fictional Pasadena A = 1 clicked impression
  / 2 impressions = 50.00%; fictional Pasadena B = 0 / 2 = 0.00%.
- These values are test expectations, not sponsor or neighborhood
  performance. The verifier removed its temporary records.
- Lint and production-mode Docker build passed.
- Metrics 2-5 have no measured values because their instrumentation
  is not implemented on this branch.
