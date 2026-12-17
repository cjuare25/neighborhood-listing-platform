import "server-only";

import { z } from "zod";
import {
  contextSchema,
  selectSponsor,
} from "./selector";

export class Lab6Error extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "Lab6Error";
  }
}

function configuration() {
  const rawUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!rawUrl || !serviceKey || serviceKey === publicKey) {
    throw new Lab6Error(503, "Sponsor service is unavailable.");
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Lab6Error(503, "Sponsor service is unavailable.");
  }

  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(local && url.protocol === "http:"))
    || url.username || url.password || url.search || url.hash
    || url.pathname !== "/"
  ) {
    throw new Lab6Error(503, "Sponsor service is unavailable.");
  }

  return { origin: url.origin, serviceKey };
}

/**
 * Trusted server access only. Never pass a request-provided path here.
 */
export async function lab6Database(
  path: string,
  method: "GET" | "POST",
  data?: unknown,
): Promise<unknown> {
  if (
    !path.startsWith("/rest/v1/")
    || path.includes("\\")
    || path.includes("#")
    || path.includes("..")
  ) {
    throw new Lab6Error(503, "Sponsor service is unavailable.");
  }

  const { origin, serviceKey } = configuration();
  const headers = new Headers({
    apikey: serviceKey,
    Accept: "application/json",
  });

  // Legacy service keys are JWTs; newer secret keys use apikey only.
  if (serviceKey.split(".").length === 3) {
    headers.set("Authorization", "Bearer " + serviceKey);
  }
  if (data !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const response = await fetch(origin + path, {
      method,
      headers,
      body: data === undefined ? undefined : JSON.stringify(data),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Lab6Error(503, "Sponsor service is unavailable.");
    }

    if (response.status === 204) return null;
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  } catch {
    throw new Lab6Error(503, "Sponsor service is unavailable.");
  }
}

const queryResultSchema = z.object({
  propertyId: z.string().uuid(),
  zipCode: z.string().regex(/^[0-9]{5}$/),
  geographyMode: z.enum(["reference", "synthetic_demo"]),
  candidates: z.array(z.unknown()).max(10_000),
}).strict();

const requestContextSchema = contextSchema.pick({
  propertyId: true,
  placement: true,
  nowMs: true,
});

export async function selectionForProperty(
  propertyId: string,
  placement: "property_detail" | "results_banner",
  nowMs = Date.now(),
) {
  const input = requestContextSchema.safeParse({
    propertyId, placement, nowMs,
  });
  if (!input.success) {
    throw new Lab6Error(400, "Invalid sponsor context.");
  }

  const raw = await lab6Database(
    "/rest/v1/rpc/lab6_sponsor_context",
    "POST",
    {
      p_property_id: input.data.propertyId,
      p_placement: input.data.placement,
      p_at: new Date(input.data.nowMs).toISOString(),
    },
  );

  if (raw === null) {
    throw new Lab6Error(404, "Property context is unavailable.");
  }

  const result = queryResultSchema.safeParse(raw);
  if (!result.success) {
    throw new Lab6Error(503, "Sponsor service is unavailable.");
  }

  if (
    result.data.propertyId.toLowerCase() !== input.data.propertyId
  ) {
    throw new Lab6Error(503, "Sponsor service is unavailable.");
  }

  const context = contextSchema.parse({
    propertyId: result.data.propertyId,
    zipCode: result.data.zipCode,
    geographyMode: result.data.geographyMode,
    placement: input.data.placement,
    nowMs: input.data.nowMs,
  });

  return {
    context,
    selection: selectSponsor(context, result.data.candidates),
  };
}
