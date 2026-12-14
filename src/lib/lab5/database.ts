import "server-only";

import { z } from "zod";
import {
  adminPatchSchema,
  createPropertySchema,
  listingSchema,
  ownerPatchSchema,
  propertyIdSchema,
} from "./contracts";

export class Lab5Error extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface Actor {
  id: string;
  role: "admin" | "property_owner" | "sponsor" | "public";
  token: string;
}

const columns = [
  "id", "address", "price", "bedrooms", "bathrooms",
  "square_feet", "status", "created_at", "updated_at",
].join(",");

function settings() {
  try {
    const raw = process.env.SUPABASE_URL ?? "";
    const url = new URL(raw);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (
      (url.protocol !== "https:" && !(local && url.protocol === "http:"))
      || url.username || url.password || url.search || url.hash
      || url.pathname !== "/"
    ) throw new Error();

    const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    if (!key || key === serviceKey) throw new Error();

    return { url: url.origin, key, serviceKey };
  } catch {
    throw new Lab5Error(503, "Database configuration is unavailable.");
  }
}

async function upstream(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH";
    data?: unknown;
    token?: string;
    service?: boolean;
  } = {},
): Promise<unknown> {
  const config = settings();
  const key = options.service ? config.serviceKey : config.key;
  if (!key) throw new Lab5Error(503, "Database configuration is unavailable.");

  const headers = new Headers({ apikey: key, Accept: "application/json" });
  const bearer = options.service
    ? (key.split(".").length === 3 ? key : undefined)
    : options.token ?? (key.split(".").length === 3 ? key : undefined);

  if (bearer) headers.set("Authorization", "Bearer " + bearer);
  if (options.data !== undefined) {
    headers.set("Content-Type", "application/json");
    headers.set("Prefer", "return=representation");
  }

  let response: Response;
  try {
    response = await fetch(config.url + path, {
      method: options.method ?? "GET",
      headers,
      body: options.data === undefined ? undefined : JSON.stringify(options.data),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Lab5Error(503, "Database service is temporarily unavailable.");
  }

  if (!response.ok) {
    if (path === "/auth/v1/user" && [401, 403].includes(response.status)) {
      throw new Lab5Error(401, "A valid user session is required.");
    }
    if (response.status === 403) {
      throw new Lab5Error(403, "This operation is not permitted.");
    }
    if ([400, 409].includes(response.status)) {
      throw new Lab5Error(400, "The database rejected this change.");
    }
    throw new Lab5Error(503, "Database service is temporarily unavailable.");
  }

  try {
    return await response.json();
  } catch {
    throw new Lab5Error(503, "Database service returned an invalid response.");
  }
}

function propertyPath(params: Record<string, string>) {
  return "/rest/v1/properties?" + new URLSearchParams({
    select: columns, ...params,
  }).toString();
}

export async function verifiedActor(request: Request): Promise<Actor> {
  const match = /^Bearer ([^\s]+)$/i.exec(
    request.headers.get("authorization") ?? "",
  );
  if (!match || match[1].length > 8000) {
    throw new Lab5Error(401, "A valid user session is required.");
  }

  const token = match[1];
  const identity = z.object({ id: propertyIdSchema }).parse(
    await upstream("/auth/v1/user", { token }),
  );

  const profiles = z.array(z.object({
    id: propertyIdSchema,
    role: z.enum(["admin", "property_owner", "sponsor", "public"]),
  })).max(1).parse(await upstream(
    "/rest/v1/profiles?" + new URLSearchParams({
      select: "id,role", id: "eq." + identity.id,
    }).toString(),
    { token },
  ));

  if (profiles.length !== 1 || profiles[0].id !== identity.id) {
    throw new Lab5Error(403, "An authorized profile is required.");
  }
  return { id: identity.id, role: profiles[0].role, token };
}

export async function publicListings() {
  return z.array(listingSchema).max(50).parse(await upstream(propertyPath({
    status: "eq.approved", order: "created_at.asc,id.asc", limit: "50",
  })));
}

export async function createOwnProperty(actor: Actor, input: unknown) {
  if (actor.role !== "property_owner") {
    throw new Lab5Error(403, "A property-owner profile is required.");
  }
  const data = createPropertySchema.parse(input);
  const rows = z.array(listingSchema).length(1).parse(await upstream(
    propertyPath({}),
    {
      method: "POST", token: actor.token,
      data: { ...data, owner_id: actor.id, status: "draft" },
    },
  ));
  return rows[0];
}

export async function updateAuthorizedProperty(
  actor: Actor, rawId: string, input: unknown,
) {
  const id = propertyIdSchema.parse(rawId);
  const admin = actor.role === "admin";
  if (!admin && actor.role !== "property_owner") {
    throw new Lab5Error(403, "This operation is not permitted.");
  }
  const data = (admin ? adminPatchSchema : ownerPatchSchema).parse(input);
  const params: Record<string, string> = { id: "eq." + id };
  if (!admin) {
    params.owner_id = "eq." + actor.id;
    params.status = "in.(draft,rejected)";
  }

  const rows = z.array(listingSchema).max(1).parse(await upstream(
    propertyPath(params),
    {
      method: "PATCH", data,
      token: admin ? undefined : actor.token,
      service: admin,
    },
  ));
  if (rows.length !== 1) {
    throw new Lab5Error(404, "Listing was not found or is not editable.");
  }
  return rows[0];
}
