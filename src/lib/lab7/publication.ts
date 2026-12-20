import { z } from "zod";

export const MAX_COPY_CHARACTERS = 119;

function singleLine(maximum: number) {
  return z.string().min(1).refine(
    (value) => value === value.trim()
      && Array.from(value).length <= maximum
      && !/[\u0000-\u001f\u007f]/.test(value),
    "Use a single trimmed line within the character limit.",
  );
}

const timestamp = z.string().refine((value) => {
  try {
    return new Date(value).toISOString() === value;
  } catch {
    return false;
  }
}, "Use a canonical UTC timestamp with milliseconds.");

export const sourceFactsSchema = z.object({
  demonstration: z.literal(true),
  businessName: singleLine(120),
  offer: singleLine(119),
  address: singleLine(200),
  startsAt: timestamp,
  endsAt: timestamp,
  destinationUrl: z.literal("https://example.com/lab7-coffee"),
}).strict().superRefine((value, context) => {
  if (Date.parse(value.endsAt) <= Date.parse(value.startsAt)) {
    context.addIssue({
      code: "custom",
      path: ["endsAt"],
      message: "Offer end must follow its start.",
    });
  }
});

export const publicationSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,80}$/),
  briefId: z.literal("echo-demo-coffee-v1"),
  briefVersion: z.literal(1),
  sourceBriefSha256: z.string().regex(/^[a-f0-9]{64}$/),
  sourceVariantId: z.string().regex(/^[a-z0-9-]{1,80}$/),
  status: z.enum(["draft", "approved", "rejected", "expired"]),
  text: singleLine(MAX_COPY_CHARACTERS),
  sourceFacts: sourceFactsSchema,
  approvedBy: singleLine(120).nullable(),
  approvedAt: timestamp.nullable(),
}).strict().superRefine((value, context) => {
  if (
    value.status === "approved"
    && (value.approvedBy === null || value.approvedAt === null)
  ) {
    context.addIssue({
      code: "custom",
      path: ["approvedBy"],
      message: "Approved copy requires a recorded human reviewer and date.",
    });
  }
});

export type Publication = z.infer<typeof publicationSchema>;

export type PublicationState =
  | "invalid"
  | "draft"
  | "rejected"
  | "expired"
  | "scheduled"
  | "approved";

export function publicationState(
  input: unknown,
  nowMs: number,
): PublicationState {
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) return "invalid";

  const parsed = publicationSchema.safeParse(input);
  if (!parsed.success) return "invalid";

  const record = parsed.data;
  if (record.status !== "approved") return record.status;

  if (Date.parse(record.approvedAt!) > nowMs) return "invalid";
  if (nowMs >= Date.parse(record.sourceFacts.endsAt)) return "expired";
  if (nowMs < Date.parse(record.sourceFacts.startsAt)) return "scheduled";

  return "approved";
}

export function selectApprovedCopy(
  input: unknown,
  nowMs: number,
): Publication | null {
  if (publicationState(input, nowMs) !== "approved") return null;
  return publicationSchema.parse(input);
}
