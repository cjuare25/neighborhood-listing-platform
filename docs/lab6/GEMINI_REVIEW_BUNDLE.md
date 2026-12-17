# Lab 6 Adversarial AI Review

Act as an adversarial tester for this contextual sponsor-selection
function. Generate boundary cases involving dates, ZIP codes, empty
data, ties, unapproved records, and unsafe URLs.
Do not propose user profiling.

Inspect the attached actual selector, tests, and policy.
For each finding:
- Identify the relevant code and severity.
- Distinguish a reproduced-by-reasoning defect from a possible risk.
- Propose a minimal fix when needed.
- Give a concrete Vitest case with its expected outcome.

Consider:
- Start-inclusive/end-exclusive timestamps and invalid calendar dates.
- Radius boundaries, missing coverage, and synthetic geography.
- Invalid/leading-zero ZIPs.
- NaN, Infinity, missing fields, and unexpected identity fields.
- Conflicting campaign IDs and reordered candidate arrays.
- Hostname tricks, credentials, ports, encoded URLs, and unsafe schemes.
- Nonmutation and deterministic ranking.

The database query, redirect route, and telemetry integration have not
yet been implemented. Identify recommendations for them separately.
Do not claim to have executed code, tests, or a browser.
Use no credentials or private data.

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


## src/lib/lab6/selector.ts
```ts
import { z } from "zod";

const id = z.string().uuid().transform((value) => value.toLowerCase());
const zip = z.string().regex(/^[0-9]{5}$/);
const timestamp = z.string().refine((value) => {
  try {
    return new Date(value).toISOString() === value;
  } catch {
    return false;
  }
}, "Use a canonical UTC timestamp with milliseconds.");

export const contextSchema = z.object({
  propertyId: id,
  zipCode: zip,
  placement: z.enum(["property_detail", "results_banner"]),
  nowMs: z.number().int().min(0).max(8_640_000_000_000_000),
  geographyMode: z.enum(["reference", "synthetic_demo"]),
}).strict();

export const candidateSchema = z.object({
  campaignId: id,
  sponsorId: id,
  name: z.string().trim().min(2).max(120),
  approvalStatus: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  sponsorActive: z.boolean(),
  campaignActive: z.boolean(),
  placement: z.enum(["property_detail", "results_banner"]),
  startsAt: timestamp,
  endsAt: timestamp,
  primaryZip: zip,
  radiusMiles: z.number().min(0).max(100),
  priority: z.number().int().min(0).max(100),
  approvedHost: z.string().min(1).max(253),
  destinationUrl: z.string().min(1).max(2048),
  nearby: z.array(z.object({
    zipCode: zip,
    distanceMiles: z.number().positive().max(1000),
    source: z.enum(["approved_reference", "synthetic_fixture"]),
  }).strict()).max(100),
}).strict().refine(
  (value) => Date.parse(value.startsAt) < Date.parse(value.endsAt),
  "Campaign start must precede its end.",
).refine(
  (value) => new Set(value.nearby.map((scope) => scope.zipCode)).size
    === value.nearby.length,
  "Nearby ZIP scopes must be unique.",
);

export type SponsorContext = z.infer<typeof contextSchema>;
export type SponsorCandidate = z.infer<typeof candidateSchema>;

export interface SponsorSelection {
  campaignId: string;
  sponsorId: string;
  name: string;
  destinationUrl: string;
  matchKind: "exact_zip" | "nearby";
  distanceMiles: number;
  priority: number;
  reason: string;
}

export function approvedDestination(value: string, host: string): string | null {
  if (host !== host.trim() || /[\u0000-\u0020\u007f\\]/.test(value)) return null;
  const approved = host.toLowerCase();
  const dns = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
  if (!dns.test(approved)) return null;
  if (["localhost", "local", "internal", "lan", "home", "test", "invalid"]
    .some((suffix) => approved === suffix || approved.endsWith("." + suffix))) {
    return null;
  }

  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" || url.username || url.password
      || url.port || url.hash || url.hostname !== approved
    ) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function selectSponsor(
  input: unknown,
  candidates: readonly unknown[],
): SponsorSelection | null {
  const parsedContext = contextSchema.safeParse(input);
  if (!parsedContext.success || !Array.isArray(candidates)) return null;
  const context = parsedContext.data;

  const valid = candidates.flatMap((candidate) => {
    const result = candidateSchema.safeParse(candidate);
    return result.success ? [result.data] : [];
  });
  const occurrences = new Map<string, number>();
  for (const candidate of valid) {
    occurrences.set(
      candidate.campaignId,
      (occurrences.get(candidate.campaignId) ?? 0) + 1,
    );
  }

  const eligible: SponsorSelection[] = [];
  for (const candidate of valid) {
    if (
      occurrences.get(candidate.campaignId) !== 1
      || candidate.approvalStatus !== "APPROVED"
      || !candidate.sponsorActive || !candidate.campaignActive
      || candidate.placement !== context.placement
      || context.nowMs < Date.parse(candidate.startsAt)
      || context.nowMs >= Date.parse(candidate.endsAt)
    ) continue;

    const destination = approvedDestination(
      candidate.destinationUrl, candidate.approvedHost,
    );
    if (!destination) continue;

    const exact = candidate.primaryZip === context.zipCode;
    const nearby = candidate.nearby.find(
      (scope) => scope.zipCode === context.zipCode
        && scope.distanceMiles <= candidate.radiusMiles
        && (scope.source === "approved_reference"
          || context.geographyMode === "synthetic_demo"),
    );
    if (!exact && !nearby) continue;

    eligible.push({
      campaignId: candidate.campaignId,
      sponsorId: candidate.sponsorId,
      name: candidate.name,
      destinationUrl: destination,
      matchKind: exact ? "exact_zip" : "nearby",
      distanceMiles: exact ? 0 : nearby!.distanceMiles,
      priority: candidate.priority,
      reason: exact
        ? "Eligible campaign for this property's exact ZIP."
        : "Eligible campaign within its documented ZIP-distance scope.",
    });
  }

  eligible.sort((left, right) =>
    right.priority - left.priority
    || Number(right.matchKind === "exact_zip") - Number(left.matchKind === "exact_zip")
    || left.distanceMiles - right.distanceMiles
    || (left.campaignId < right.campaignId ? -1
      : left.campaignId > right.campaignId ? 1 : 0),
  );
  return eligible[0] ?? null;
}

```

## src/lib/lab6/selector.test.ts
```ts
import { describe, expect, it } from "vitest";
import {
  selectSponsor,
  type SponsorCandidate,
  type SponsorContext,
} from "./selector";

const context: SponsorContext = {
  propertyId: "00000000-0000-4000-8000-000000000001",
  zipCode: "91101",
  placement: "property_detail",
  nowMs: Date.parse("2026-12-17T12:00:00.000Z"),
  geographyMode: "reference",
};

const campaign: SponsorCandidate = {
  campaignId: "00000000-0000-4000-8000-000000000010",
  sponsorId: "00000000-0000-4000-8000-000000000020",
  name: "Fictional sponsor",
  approvalStatus: "APPROVED",
  sponsorActive: true,
  campaignActive: true,
  placement: "property_detail",
  startsAt: "2026-12-01T00:00:00.000Z",
  endsAt: "2027-01-01T00:00:00.000Z",
  primaryZip: "91101",
  radiusMiles: 3,
  priority: 10,
  approvedHost: "example.com",
  destinationUrl: "https://example.com/",
  nearby: [],
};

describe("contextual sponsor selection", () => {
  it("matches the exact property ZIP", () => {
    expect(selectSponsor(context, [campaign])?.matchKind).toBe("exact_zip");
  });

  it("matches a documented nearby ZIP at the radius boundary", () => {
    const nearby = {
      ...campaign, primaryZip: "91104",
      nearby: [{
        zipCode: "91101", distanceMiles: 3, source: "approved_reference",
      }],
    };
    expect(selectSponsor(context, [nearby])?.matchKind).toBe("nearby");
  });

  it.each([
    { sponsorActive: false },
    { campaignActive: false },
    { approvalStatus: "PENDING" },
    { approvalStatus: "REJECTED" },
    { placement: "results_banner" },
    { endsAt: "2026-12-17T12:00:00.000Z" },
    { startsAt: "2026-12-18T00:00:00.000Z" },
    { destinationUrl: "javascript:alert(1)" },
    { destinationUrl: "https://unapproved.example/" },
  ])("rejects ineligible campaign: %j", (change) => {
    expect(selectSponsor(context, [{ ...campaign, ...change }])).toBeNull();
  });

  it("includes the campaign start instant", () => {
    expect(selectSponsor({
      ...context, nowMs: Date.parse(campaign.startsAt),
    }, [campaign])).not.toBeNull();
  });

  it("breaks ties by campaign ID regardless of array order", () => {
    const other = {
      ...campaign, campaignId: "00000000-0000-4000-8000-000000000011",
    };
    expect(selectSponsor(context, [other, campaign])?.campaignId)
      .toBe(campaign.campaignId);
    expect(selectSponsor(context, [campaign, other])?.campaignId)
      .toBe(campaign.campaignId);
  });

  it("rejects duplicate campaign IDs rather than depending on order", () => {
    expect(selectSponsor(context, [campaign, { ...campaign, priority: 99 }]))
      .toBeNull();
  });

  it("returns no match for empty or unrelated data", () => {
    expect(selectSponsor(context, [])).toBeNull();
    expect(selectSponsor({ ...context, zipCode: "99999" }, [campaign])).toBeNull();
  });

  it("does not mutate frozen input", () => {
    const frozen = Object.freeze({ ...campaign });
    expect(selectSponsor(context, Object.freeze([frozen]))).not.toBeNull();
    expect(frozen.priority).toBe(10);
  });
});

```
