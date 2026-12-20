import { z } from "zod";
import {
  MAX_COPY_CHARACTERS,
  sourceFactsSchema,
} from "./publication";

export const publicOfferSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,80}$/),
  text: z.string().min(1).refine(
    (value) => Array.from(value).length <= MAX_COPY_CHARACTERS
      && value === value.trim()
      && !/[\u0000-\u001f\u007f]/.test(value),
    "Invalid promotional copy.",
  ),
  sourceFacts: sourceFactsSchema,
  approval: z.object({
    status: z.literal("approved"),
    approvedAt: z.string().datetime({ precision: 3 }),
  }).strict(),
}).strict();

export const offerResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("unavailable"),
    message: z.literal("No approved demonstration offer is currently available."),
  }).strict(),
  z.object({
    status: z.literal("published"),
    disclosure: z.literal("Sponsored · Fictional classroom demonstration"),
    offer: publicOfferSchema,
  }).strict(),
]);

export type PublicOffer = z.infer<typeof publicOfferSchema>;
export type OfferResponse = z.infer<typeof offerResponseSchema>;

export function isPublicOfferCurrent(
  input: unknown,
  nowMs: number,
): boolean {
  const parsed = publicOfferSchema.safeParse(input);
  if (!parsed.success || !Number.isSafeInteger(nowMs) || nowMs < 0) {
    return false;
  }
  const offer = parsed.data;
  return Date.parse(offer.approval.approvedAt) <= nowMs
    && Date.parse(offer.sourceFacts.startsAt) <= nowMs
    && nowMs < Date.parse(offer.sourceFacts.endsAt);
}
