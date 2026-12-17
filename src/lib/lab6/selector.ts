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
  geographySource: "exact_zip" | "approved_reference" | "synthetic_fixture";
  distanceMiles: number;
  priority: number;
  reason: string;
}

export function approvedDestination(value: string, host: string): string | null {
  if (
    value.length > 2048 || host.length > 253
    || host !== host.trim()
    || /[\u0000-\u0020\u007f\\]|\s/.test(value)
    || value.includes("#")
    || !/^https:\/\/[^/?#]+(?:[/?#]|$)/i.test(value)
    || /^https:\/\/[^/?#]*@/i.test(value)
  ) return null;
  const approved = host.toLowerCase();
  const dns = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
  if (!dns.test(approved)) return null;
  if (["localhost", "local", "localdomain", "internal", "lan", "home", "arpa", "corp", "intranet", "test", "invalid"]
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
      geographySource: exact ? "exact_zip" : nearby!.source,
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
