import { createHash } from "node:crypto";
import { z } from "zod";
import {
  selectApprovedCopy,
  sourceFactsSchema,
  type Publication,
} from "./publication";

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return "[" + value.map(canonicalJson).join(",") + "]";
  }
  if (value !== null && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return "{" + Object.keys(object).sort().map(
      (key) => JSON.stringify(key) + ":" + canonicalJson(object[key]),
    ).join(",") + "}";
  }
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error("Expected JSON data.");
  return encoded;
}

export function briefDigest(brief: unknown): string {
  return createHash("sha256").update(canonicalJson(brief)).digest("hex");
}

const reviewedBriefSchema = z.object({
  id: z.literal("echo-demo-coffee-v1"),
  version: z.literal(1),
  status: z.literal("approved"),
  reviewedBy: z.string().trim().min(1).max(120),
  reviewedAt: z.string(),
}).passthrough();

export function selectCurrentPublication(
  input: unknown,
  currentBrief: unknown,
  nowMs: number,
): Publication | null {
  const publication = selectApprovedCopy(input, nowMs);
  const parsed = reviewedBriefSchema.safeParse(currentBrief);
  if (!publication || !parsed.success) return null;

  const brief = parsed.data;
  const reviewedAt = Date.parse(brief.reviewedAt);
  if (!Number.isFinite(reviewedAt) || reviewedAt > nowMs) return null;
  if (new Date(reviewedAt).toISOString() !== brief.reviewedAt) return null;
  if (reviewedAt > Date.parse(publication.approvedAt!)) return null;

  const facts = sourceFactsSchema.safeParse({
    demonstration: brief.demonstration,
    businessName: brief.businessName,
    offer: brief.offer,
    address: brief.address,
    startsAt: brief.startsAt,
    endsAt: brief.endsAt,
    destinationUrl: brief.destinationUrl,
  });
  if (!facts.success) return null;

  if (publication.sourceBriefSha256 !== briefDigest(brief)) return null;
  if (canonicalJson(publication.sourceFacts) !== canonicalJson(facts.data)) {
    return null;
  }

  return publication;
}
