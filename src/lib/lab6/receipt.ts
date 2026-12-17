import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const lifetimeMs = 10 * 60 * 1000;

const receiptSchema = z.object({
  receiptId: z.string().uuid(),
  propertyId: z.string().uuid(),
  campaignId: z.string().uuid(),
  sponsorId: z.string().uuid(),
  placement: z.enum(["property_detail", "results_banner"]),
  issuedAt: z.number().int().nonnegative().safe(),
  expiresAt: z.number().int().nonnegative().safe(),
}).strict();

export type PlacementReceipt = z.infer<typeof receiptSchema>;

function signature(payload: string): Buffer {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || secret.length < 32) {
    throw new Error("Placement signing is unavailable.");
  }
  const key = createHmac("sha256", secret)
    .update("lab6:placement-receipt:v1")
    .digest();

  return createHmac("sha256", key)
    .update("v1." + payload)
    .digest();
}

export function issueReceipt(
  input: Pick<
    PlacementReceipt,
    "propertyId" | "campaignId" | "sponsorId" | "placement"
  >,
  nowMs = Date.now(),
): string {
  const receipt = receiptSchema.parse({
    ...input,
    receiptId: randomUUID(),
    issuedAt: nowMs,
    expiresAt: nowMs + lifetimeMs,
  });
  const payload = Buffer.from(JSON.stringify(receipt)).toString("base64url");
  return "v1." + payload + "." + signature(payload).toString("base64url");
}

export function verifyReceipt(
  token: string,
  nowMs = Date.now(),
): PlacementReceipt | null {
  if (
    token.length > 2048
    || !Number.isSafeInteger(nowMs)
    || nowMs < 0
  ) return null;

  const parts = token.split(".");
  if (
    parts.length !== 3
    || parts[0] !== "v1"
    || !/^[A-Za-z0-9_-]+$/.test(parts[1])
    || !/^[A-Za-z0-9_-]{43}$/.test(parts[2])
  ) return null;

  const supplied = Buffer.from(parts[2], "base64url");
  const expected = signature(parts[1]);
  if (
    supplied.length !== expected.length
    || supplied.toString("base64url") !== parts[2]
    || !timingSafeEqual(supplied, expected)
  ) return null;

  try {
    const decoded = Buffer.from(parts[1], "base64url");
    if (decoded.toString("base64url") !== parts[1]) return null;
    const result = receiptSchema.safeParse(
      JSON.parse(decoded.toString("utf8")),
    );
    if (!result.success) return null;

    const receipt = result.data;
    if (
      receipt.expiresAt - receipt.issuedAt !== lifetimeMs
      || receipt.issuedAt > nowMs
      || nowMs >= receipt.expiresAt
    ) return null;

    return receipt;
  } catch {
    return null;
  }
}
