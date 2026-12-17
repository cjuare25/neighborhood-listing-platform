import { z } from "zod";

const page = {
  propertyId: z.string().uuid(),
  zipCode: z.string().regex(/^[0-9]{5}$/),
  demonstration: z.boolean(),
};

const matched = z.object({
  ...page,
  status: z.literal("matched"),
  disclosure: z.enum(["Sponsored", "Sponsored · Demonstration sponsor"]),
  sponsor: z.object({
    id: z.string().uuid(),
    campaignId: z.string().uuid(),
    name: z.string().min(2).max(120),
    matchKind: z.enum(["exact_zip", "nearby"]),
    distanceMiles: z.number().min(0).max(100),
    geographySource: z.enum([
      "exact_zip", "approved_reference", "synthetic_fixture",
    ]),
    reason: z.string().min(1).max(300),
  }).strict(),
  receipt: z.string().min(1).max(2048),
  clickUrl: z.string().max(3000),
}).strict();

const house = z.object({
  ...page,
  status: z.literal("house"),
  message: z.string().min(1).max(300),
}).strict();

export const sponsorMatchResponseSchema = z.discriminatedUnion(
  "status", [matched, house],
).superRefine((value, context) => {
  if (value.status !== "matched") return;
  if (
    value.clickUrl !== "/api/lab6/click?receipt="
      + encodeURIComponent(value.receipt)
  ) {
    context.addIssue({
      code: "custom", message: "Unexpected sponsor link.",
    });
  }
  if (
    value.demonstration
    && value.disclosure !== "Sponsored · Demonstration sponsor"
  ) {
    context.addIssue({
      code: "custom", message: "Demonstration disclosure is required.",
    });
  }
  if (
    value.sponsor.geographySource === "synthetic_fixture"
    && !value.demonstration
  ) {
    context.addIssue({
      code: "custom", message: "Synthetic geography requires disclosure.",
    });
  }
});

export type SponsorMatchResponse = z.infer<typeof sponsorMatchResponseSchema>;
