import "server-only";

import { z } from "zod";
import records from "../../../content/lab7/approved/assets.json";

const assetSchema = z.object({
  key: z.enum(["property-illustration", "coffee-storefront"]),
  url: z.string().regex(
    /^\/assets\/lab7\/(?:property-illustration|coffee-storefront)-1280\.webp$/,
  ),
  width: z.literal(1280),
  height: z.literal(720),
  alt: z.string().trim().min(1).max(300),
  creator: z.string().trim().min(1).max(120),
  sourceUrl: z.string().regex(
    /^https:\/\/commons\.wikimedia\.org\/wiki\/File:[A-Za-z0-9_.%-]+$/,
  ),
  license: z.enum(["CC BY 2.0", "CC0 1.0"]),
  licenseUrl: z.enum([
    "https://creativecommons.org/licenses/by/2.0/",
    "https://creativecommons.org/publicdomain/zero/1.0/",
  ]),
  attribution: z.string().trim().min(1).max(400),
  notice: z.string().trim().min(1).max(400),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  status: z.literal("approved"),
  approvedBy: z.string().trim().min(1).max(120),
  approvedAt: z.string().datetime({ precision: 3 }),
}).strict();

export type ApprovedAsset = z.infer<typeof assetSchema>;

export function approvedAssets(nowMs: number): ApprovedAsset[] {
  const parsed = z.array(assetSchema).max(2).safeParse(records);
  if (!parsed.success) return [];

  const keys = parsed.data.map((asset) => asset.key);
  if (new Set(keys).size !== keys.length) return [];

  return parsed.data.filter(
    (asset) => Date.parse(asset.approvedAt) <= nowMs
      && asset.url === `/assets/lab7/${asset.key}-1280.webp`,
  );
}

export async function loadApprovedAssets(): Promise<ApprovedAsset[]> {
  return approvedAssets(Date.now());
}
