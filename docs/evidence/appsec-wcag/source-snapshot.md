# Audited Source Snapshot

Base commit: 5e7613877b61171277232e9b904b20745d8273bc

## src/lib/lab5/contracts.ts

```text
1: import { z } from "zod";
2:
3: const address = z.string().trim().min(5).max(200).refine(
4:   (value) => !/[\u0000-\u001f\u007f]/.test(value),
5:   "Address contains control characters.",
6: );
7:
8: const fields = {
9:   address,
10:   price: z.number().min(0).max(100_000_000).multipleOf(0.01),
11:   bedrooms: z.number().int().min(0).max(100),
12:   bathrooms: z.number().min(0).max(99.9).multipleOf(0.1),
13:   square_feet: z.number().int().min(1).max(1_000_000),
14: };
15:
16: export const propertyIdSchema = z.string().uuid();
17:
18: export const createPropertySchema = z.object(fields).strict();
19:
20: export const ownerPatchSchema = z.object(fields).partial().strict().refine(
21:   (value) => Object.keys(value).length > 0,
22:   "Supply at least one editable field.",
23: );
24:
25: export const adminPatchSchema = z.object({
26:   ...fields,
27:   status: z.enum(["draft", "pending", "approved", "rejected"]),
28: }).partial().strict().refine(
29:   (value) => Object.keys(value).length > 0,
30:   "Supply at least one editable field.",
31: );
32:
33: export const listingSchema = z.object({
34:   id: propertyIdSchema,
35:   address: z.string(),
36:   price: z.number(),
37:   bedrooms: z.number().int(),
38:   bathrooms: z.number(),
39:   square_feet: z.number().int(),
40:   status: z.enum(["draft", "pending", "approved", "rejected"]),
41:   created_at: z.string().datetime({ offset: true }),
42:   updated_at: z.string().datetime({ offset: true }),
43: }).strict();
44:
45: export const listingsResponseSchema = z.object({
46:   properties: z.array(listingSchema).max(50),
47: }).strict();
```

## src/lib/lab5/database.ts

```text
1: import "server-only";
2:
3: import { z } from "zod";
4: import {
5:   adminPatchSchema,
6:   createPropertySchema,
7:   listingSchema,
8:   ownerPatchSchema,
9:   propertyIdSchema,
10: } from "./contracts";
11:
12: export class Lab5Error extends Error {
13:   constructor(public status: number, message: string) {
14:     super(message);
15:   }
16: }
17:
18: export interface Actor {
19:   id: string;
20:   role: "admin" | "property_owner" | "sponsor" | "public";
21:   token: string;
22: }
23:
24: const columns = [
25:   "id", "address", "price", "bedrooms", "bathrooms",
26:   "square_feet", "status", "created_at", "updated_at",
27: ].join(",");
28:
29: function settings() {
30:   try {
31:     const raw = process.env.SUPABASE_URL ?? "";
32:     const url = new URL(raw);
33:     const local = ["localhost", "127.0.0.1"].includes(url.hostname);
34:     if (
35:       (url.protocol !== "https:" && !(local && url.protocol === "http:"))
36:       || url.username || url.password || url.search || url.hash
37:       || url.pathname !== "/"
38:     ) throw new Error();
39:
40:     const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
41:     const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
42:     if (!key || key === serviceKey) throw new Error();
43:
44:     return { url: url.origin, key, serviceKey };
45:   } catch {
46:     throw new Lab5Error(503, "Database configuration is unavailable.");
47:   }
48: }
49:
50: async function upstream(
51:   path: string,
52:   options: {
53:     method?: "GET" | "POST" | "PATCH";
54:     data?: unknown;
55:     token?: string;
56:     service?: boolean;
57:   } = {},
58: ): Promise<unknown> {
59:   const config = settings();
60:   const key = options.service ? config.serviceKey : config.key;
61:   if (!key) throw new Lab5Error(503, "Database configuration is unavailable.");
62:
63:   const headers = new Headers({ apikey: key, Accept: "application/json" });
64:   const bearer = options.service
65:     ? (key.split(".").length === 3 ? key : undefined)
66:     : options.token ?? (key.split(".").length === 3 ? key : undefined);
67:
68:   if (bearer) headers.set("Authorization", "Bearer " + bearer);
69:   if (options.data !== undefined) {
70:     headers.set("Content-Type", "application/json");
71:     headers.set("Prefer", "return=representation");
72:   }
73:
74:   let response: Response;
75:   try {
76:     response = await fetch(config.url + path, {
77:       method: options.method ?? "GET",
78:       headers,
79:       body: options.data === undefined ? undefined : JSON.stringify(options.data),
80:       cache: "no-store",
81:       redirect: "error",
82:       signal: AbortSignal.timeout(8000),
83:     });
84:   } catch {
85:     throw new Lab5Error(503, "Database service is temporarily unavailable.");
86:   }
87:
88:   if (!response.ok) {
89:     if (path === "/auth/v1/user" && [401, 403].includes(response.status)) {
90:       throw new Lab5Error(401, "A valid user session is required.");
91:     }
92:     if (response.status === 403) {
93:       throw new Lab5Error(403, "This operation is not permitted.");
94:     }
95:     if ([400, 409].includes(response.status)) {
96:       throw new Lab5Error(400, "The database rejected this change.");
97:     }
98:     throw new Lab5Error(503, "Database service is temporarily unavailable.");
99:   }
100:
101:   try {
102:     return await response.json();
103:   } catch {
104:     throw new Lab5Error(503, "Database service returned an invalid response.");
105:   }
106: }
107:
108: function propertyPath(params: Record<string, string>) {
109:   return "/rest/v1/properties?" + new URLSearchParams({
110:     select: columns, ...params,
111:   }).toString();
112: }
113:
114: export async function verifiedActor(request: Request): Promise<Actor> {
115:   const match = /^Bearer ([^\s]+)$/i.exec(
116:     request.headers.get("authorization") ?? "",
117:   );
118:   if (!match || match[1].length > 8000) {
119:     throw new Lab5Error(401, "A valid user session is required.");
120:   }
121:
122:   const token = match[1];
123:   const identity = z.object({ id: propertyIdSchema }).parse(
124:     await upstream("/auth/v1/user", { token }),
125:   );
126:
127:   const profiles = z.array(z.object({
128:     id: propertyIdSchema,
129:     role: z.enum(["admin", "property_owner", "sponsor", "public"]),
130:   })).max(1).parse(await upstream(
131:     "/rest/v1/profiles?" + new URLSearchParams({
132:       select: "id,role", id: "eq." + identity.id,
133:     }).toString(),
134:     { token },
135:   ));
136:
137:   if (profiles.length !== 1 || profiles[0].id !== identity.id) {
138:     throw new Lab5Error(403, "An authorized profile is required.");
139:   }
140:   return { id: identity.id, role: profiles[0].role, token };
141: }
142:
143: export async function publicListings() {
144:   return z.array(listingSchema).max(50).parse(await upstream(propertyPath({
145:     status: "eq.approved", order: "created_at.asc,id.asc", limit: "50",
146:   })));
147: }
148:
149: export async function createOwnProperty(actor: Actor, input: unknown) {
150:   if (actor.role !== "property_owner") {
151:     throw new Lab5Error(403, "A property-owner profile is required.");
152:   }
153:   const data = createPropertySchema.parse(input);
154:   const rows = z.array(listingSchema).length(1).parse(await upstream(
155:     propertyPath({}),
156:     {
157:       method: "POST", token: actor.token,
158:       data: { ...data, owner_id: actor.id, status: "draft" },
159:     },
160:   ));
161:   return rows[0];
162: }
163:
164: export async function updateAuthorizedProperty(
165:   actor: Actor, rawId: string, input: unknown,
166: ) {
167:   const id = propertyIdSchema.parse(rawId);
168:   const admin = actor.role === "admin";
169:   if (!admin && actor.role !== "property_owner") {
170:     throw new Lab5Error(403, "This operation is not permitted.");
171:   }
172:   const data = (admin ? adminPatchSchema : ownerPatchSchema).parse(input);
173:   const params: Record<string, string> = { id: "eq." + id };
174:   if (!admin) {
175:     params.owner_id = "eq." + actor.id;
176:     params.status = "in.(draft,rejected)";
177:   }
178:
179:   const rows = z.array(listingSchema).max(1).parse(await upstream(
180:     propertyPath(params),
181:     {
182:       method: "PATCH", data,
183:       token: admin ? undefined : actor.token,
184:       service: admin,
185:     },
186:   ));
187:   if (rows.length !== 1) {
188:     throw new Lab5Error(404, "Listing was not found or is not editable.");
189:   }
190:   return rows[0];
191: }
```

## src/lib/lab5/http.ts

```text
1: import "server-only";
2:
3: import type { z } from "zod";
4: import { checkApiOrigin } from "@/lib/security/cors";
5: import { enforcePublicRateLimit } from "@/lib/security/rate-limit";
6: import { Lab5Error } from "./database";
7:
8: export async function prepareRequest(request: Request) {
9:   const { headers, response } = checkApiOrigin(request);
10:   headers.set("Cache-Control", "private, no-store");
11:   headers.append("Vary", "Authorization");
12:
13:   if (response) return { headers, rejection: response };
14:   const limited = await enforcePublicRateLimit(request, headers);
15:   if (limited) return { headers, rejection: limited };
16:
17:   if (new URL(request.url).searchParams.size > 0) {
18:     return {
19:       headers,
20:       rejection: Response.json(
21:         { error: "Query parameters are not supported." },
22:         { status: 400, headers },
23:       ),
24:     };
25:   }
26:   return { headers, rejection: null };
27: }
28:
29: export async function validatedBody<T>(
30:   request: Request, schema: z.ZodType<T>,
31: ): Promise<T> {
32:   const contentType = (request.headers.get("content-type") ?? "")
33:     .split(";")[0].trim().toLowerCase();
34:   if (contentType !== "application/json") {
35:     throw new Lab5Error(415, "Use application/json.");
36:   }
37:   if (!request.body) throw new Lab5Error(400, "A JSON body is required.");
38:
39:   const reader = request.body.getReader();
40:   const chunks: Uint8Array[] = [];
41:   let size = 0;
42:
43:   try {
44:     while (true) {
45:       const { value, done } = await reader.read();
46:       if (done) break;
47:       size += value.byteLength;
48:       if (size > 10_240) {
49:         await reader.cancel();
50:         throw new Lab5Error(413, "Request body is too large.");
51:       }
52:       chunks.push(value);
53:     }
54:   } finally {
55:     reader.releaseLock();
56:   }
57:
58:   const bytes = new Uint8Array(size);
59:   let offset = 0;
60:   for (const chunk of chunks) {
61:     bytes.set(chunk, offset);
62:     offset += chunk.byteLength;
63:   }
64:
65:   let value: unknown;
66:   try {
67:     value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
68:   } catch {
69:     throw new Lab5Error(400, "Provide valid JSON.");
70:   }
71:
72:   const result = schema.safeParse(value);
73:   if (!result.success) {
74:     throw new Lab5Error(400, "Invalid property fields.");
75:   }
76:   return result.data;
77: }
78:
79: export function safeError(error: unknown, headers: Headers) {
80:   if (error instanceof Lab5Error) {
81:     if (error.status === 401) headers.set("WWW-Authenticate", "Bearer");
82:     return Response.json(
83:       { error: error.message }, { status: error.status, headers },
84:     );
85:   }
86:   console.error("lab5.request_unavailable");
87:   return Response.json(
88:     { error: "Property service is temporarily unavailable." },
89:     { status: 503, headers },
90:   );
91: }
```

## src/lib/security/rate-limit.ts

```text
1: import { createHash } from "node:crypto";
2: import { isIP } from "node:net";
3: import IORedis from "ioredis";
4:
5: const LIMIT = 100;
6: const WINDOW_MS = 15 * 60 * 1000;
7:
8: export class MemoryCounter {
9:   private entries = new Map<string, { count: number; expires: number }>();
10:
11:   consume(key: string, now = Date.now()) {
12:     let entry = this.entries.get(key);
13:
14:     if (!entry || entry.expires <= now) {
15:       if (this.entries.size >= 10_000) {
16:         for (const [storedKey, value] of this.entries) {
17:           if (value.expires <= now) this.entries.delete(storedKey);
18:         }
19:         if (this.entries.size >= 10_000 && !this.entries.has(key)) {
20:           throw new Error("Rate counter capacity reached.");
21:         }
22:       }
23:       entry = { count: 0, expires: now + WINDOW_MS };
24:       this.entries.set(key, entry);
25:     }
26:
27:     entry.count += 1;
28:     return {
29:       count: entry.count,
30:       remainingMs: Math.max(1, entry.expires - now),
31:     };
32:   }
33: }
34:
35: export function clientIdentity(request: Request, trustProxy = false) {
36:   // Enable only behind a private proxy that replaces X-Real-IP.
37:   const address = trustProxy ? request.headers.get("x-real-ip") : null;
38:   return address && isIP(address) ? address : "untrusted-client";
39: }
40:
41: const memory = new MemoryCounter();
42: let redis: IORedis | undefined;
43: let connecting: Promise<void> | undefined;
44:
45: async function redisCounter(url: string, key: string) {
46:   if (!redis || redis.status === "end") {
47:     redis = new IORedis(url, {
48:       lazyConnect: true,
49:       enableOfflineQueue: false,
50:       connectTimeout: 1500,
51:       commandTimeout: 1500,
52:       maxRetriesPerRequest: 1,
53:       retryStrategy: (attempt) => attempt <= 3 ? 500 : null,
54:     });
55:     redis.on("error", () => {
56:       console.error("security.rate_limit.redis_unavailable");
57:     });
58:     connecting = redis.connect().finally(() => {
59:       connecting = undefined;
60:     });
61:   }
62:
63:   if (connecting) await connecting;
64:
65:   const result = await redis.eval(
66:     `local count = redis.call('INCR', KEYS[1])
67:      if count == 1 then
68:        redis.call('PEXPIRE', KEYS[1], ARGV[1])
69:      end
70:      return {count, redis.call('PTTL', KEYS[1])}`,
71:     1,
72:     key,
73:     WINDOW_MS,
74:   );
75:
76:   if (
77:     !Array.isArray(result) || result.length !== 2
78:     || typeof result[0] !== "number" || typeof result[1] !== "number"
79:     || result[1] <= 0
80:   ) {
81:     throw new Error("Invalid rate counter response.");
82:   }
83:
84:   return { count: result[0], remainingMs: result[1] };
85: }
86:
87: export async function enforcePublicRateLimit(
88:   request: Request,
89:   headers: Headers,
90: ): Promise<Response | null> {
91:   try {
92:     const identity = clientIdentity(
93:       request,
94:       process.env.TRUST_PROXY === "true",
95:     );
96:     const digest = createHash("sha256").update(identity).digest("hex");
97:     const key = "security:properties:" + digest;
98:     const redisUrl = process.env.SECURITY_REDIS_URL;
99:
100:     if (!redisUrl && process.env.SECURITY_HARDENING_ENABLED === "true") {
101:       throw new Error("The hardened deployment requires Redis.");
102:     }
103:
104:     const result = redisUrl
105:       ? await redisCounter(redisUrl, key)
106:       : memory.consume(key);
107:
108:     headers.set("X-RateLimit-Limit", String(LIMIT));
109:     headers.set(
110:       "X-RateLimit-Remaining",
111:       String(Math.max(0, LIMIT - result.count)),
112:     );
113:
114:     if (result.count > LIMIT) {
115:       headers.set(
116:         "Retry-After",
117:         String(Math.max(1, Math.ceil(result.remainingMs / 1000))),
118:       );
119:       return Response.json(
120:         { error: "Too many requests. Please retry later." },
121:         { status: 429, headers },
122:       );
123:     }
124:
125:     return null;
126:   } catch {
127:     return Response.json(
128:       { error: "Request protection is temporarily unavailable." },
129:       { status: 503, headers },
130:     );
131:   }
132: }
```

## src/lib/security/cors.ts

```text
1: export function checkApiOrigin(
2:   request: Request,
3:   frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3000",
4: ) {
5:   const headers = new Headers({
6:     "Cache-Control": "no-store",
7:     Vary: "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
8:   });
9:
10:   function reject(message: string, status = 403) {
11:     return {
12:       headers,
13:       response: Response.json({ error: message }, { status, headers }),
14:     };
15:   }
16:
17:   try {
18:     const configured = new URL(frontendUrl);
19:     if (
20:       !["http:", "https:"].includes(configured.protocol)
21:       || configured.origin !== frontendUrl
22:     ) {
23:       return reject("API origin configuration is unavailable.", 503);
24:     }
25:   } catch {
26:     return reject("API origin configuration is unavailable.", 503);
27:   }
28:
29:   const origin = request.headers.get("origin");
30:   if (origin !== null && origin !== frontendUrl) {
31:     return reject("Origin is not allowed.");
32:   }
33:
34:   if (origin !== null) {
35:     headers.set("Access-Control-Allow-Origin", frontendUrl);
36:   }
37:
38:   if (request.method === "OPTIONS") {
39:     const method = request.headers.get("access-control-request-method");
40:     const requestedHeaders = (
41:       request.headers.get("access-control-request-headers") ?? ""
42:     ).split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
43:
44:     if (method && !["GET", "HEAD"].includes(method)) {
45:       return reject("Requested method is not allowed.");
46:     }
47:
48:     if (requestedHeaders.some(
49:       (name) => !["content-type", "authorization"].includes(name),
50:     )) {
51:       return reject("Requested headers are not allowed.");
52:     }
53:
54:     headers.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
55:     headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
56:   }
57:
58:   return { headers, response: null };
59: }
```

## src/app/api/lab5/properties/[id]/route.ts

```text
1: import {
2:   Lab5Error,
3:   updateAuthorizedProperty,
4:   verifiedActor,
5: } from "@/lib/lab5/database";
6: import {
7:   adminPatchSchema,
8:   ownerPatchSchema,
9:   propertyIdSchema,
10: } from "@/lib/lab5/contracts";
11: import {
12:   prepareRequest,
13:   safeError,
14:   validatedBody,
15: } from "@/lib/lab5/http";
16:
17: export const runtime = "nodejs";
18: export const dynamic = "force-dynamic";
19:
20: export async function PATCH(
21:   request: Request,
22:   context: { params: Promise<{ id: string }> },
23: ) {
24:   const { headers, rejection } = await prepareRequest(request);
25:   if (rejection) return rejection;
26:
27:   try {
28:     const { id } = await context.params;
29:     if (!propertyIdSchema.safeParse(id).success) {
30:       throw new Lab5Error(400, "Invalid property identifier.");
31:     }
32:
33:     const actor = await verifiedActor(request);
34:     if (!["admin", "property_owner"].includes(actor.role)) {
35:       throw new Lab5Error(403, "This operation is not permitted.");
36:     }
37:
38:     const schema = actor.role === "admin" ? adminPatchSchema : ownerPatchSchema;
39:     const input = await validatedBody(request, schema);
40:     const property = await updateAuthorizedProperty(actor, id, input);
41:     return Response.json({ property }, { headers });
42:   } catch (error) {
43:     return safeError(error, headers);
44:   }
45: }
```

## src/app/api/properties/route.ts

```text
1: import { enforcePublicRateLimit } from "@/lib/security/rate-limit";
2: import { checkApiOrigin } from "@/lib/security/cors";
3: import { sampleProperties } from "@/data/properties";
4: import { getChaosDatabase } from "@/lib/chaos/database";
5: import type { Property } from "@/types";
6: import { parsePropertyQuery } from "@/lib/security/property-query";
7:
8: export const runtime = "nodejs";
9: export const dynamic = "force-dynamic";
10:
11: interface PropertyRow {
12:   id: number;
13:   address: string;
14:   city: string;
15:   price: string;
16:   bedrooms: number;
17:   bathrooms: string;
18:   image_url: string;
19:   image_alt: string;
20: }
21:
22:
23: export async function GET(request: Request) {
24:   const { headers, response } = checkApiOrigin(request);
25:   if (response) return response;
26:
27:   const limited = await enforcePublicRateLimit(request, headers);
28:   if (limited) return limited;
29:
30:   let filters: ReturnType<typeof parsePropertyQuery>;
31:
32:   try {
33:     filters = parsePropertyQuery(new URL(request.url).searchParams);
34:   } catch {
35:     return Response.json(
36:       {
37:         error: "Invalid query parameters.",
38:         details: "minPrice must be an integer from 0 to 100000000. "
39:           + "propertyType must be all, single-family, condo, or townhouse. "
40:           + "city is limited to 100 characters; minBedrooms must be 0 through 4. Unknown and repeated parameters are not accepted.",
41:       },
42:       { status: 400, headers },
43:     );
44:   }
45:
46:   if (process.env.CHAOS_DATABASE_ENABLED !== "true") {
47:     // All three fictional sample homes are single-family properties.
48:     const properties = sampleProperties.filter((property) => {
49:       const numericPrice = Number(property.price.replace(/[$,]/g, ""));
50:       return numericPrice >= filters.minPrice
51:         && (
52:           filters.propertyType === "all"
53:           || filters.propertyType === "single-family"
54:         )
55:         && (filters.city === "" || property.city === filters.city)
56:         && property.bedrooms >= filters.minBedrooms;
57:     }).slice(0, 50);
58:
59:     return Response.json({ properties }, { headers });
60:   }
61:
62:   try {
63:     const result = await getChaosDatabase().query<PropertyRow>(
64:       `SELECT id, address, city, price, bedrooms, bathrooms,
65:               image_url, image_alt
66:        FROM properties
67:        WHERE price >= $1
68:          AND ($2::text = 'all' OR property_type = $2::text)
69:          AND ($3::text = '' OR city = $3::text)
70:          AND bedrooms >= $4
71:        ORDER BY id
72:        LIMIT 50`,
73:       [filters.minPrice, filters.propertyType, filters.city, filters.minBedrooms],
74:     );
75:
76:     const properties: Property[] = result.rows.map((row) => ({
77:       id: row.id,
78:       address: row.address,
79:       city: row.city,
80:       price: new Intl.NumberFormat("en-US", {
81:         style: "currency",
82:         currency: "USD",
83:         maximumFractionDigits: 0,
84:       }).format(Number(row.price)),
85:       bedrooms: row.bedrooms,
86:       bathrooms: Number(row.bathrooms),
87:       imageUrl: row.image_url,
88:       imageAlt: row.image_alt,
89:     }));
90:
91:     return Response.json({ properties }, { headers });
92:   } catch {
93:     console.error("chaos.database.listings_unavailable");
94:
95:     return Response.json(
96:       { error: "Property listings are temporarily unavailable." },
97:       { status: 500, headers },
98:     );
99:   }
100: }
101:
102: export function OPTIONS(request: Request) {
103:   const { headers, response } = checkApiOrigin(request);
104:   return response ?? new Response(null, { status: 204, headers });
105: }
```

## src/components/PropertyCard.tsx

```text
1: "use client";
2:
3: import { useState } from "react";
4: import Image from "next/image";
5: import Link from "next/link";
6:
7: import type { PropertyCardProps } from "@/types";
8:
9: export default function PropertyCard({
10:   property,
11:   isFavorite,
12:   onToggleFavorite,
13: }: PropertyCardProps) {
14:   const headingId = `property-title-${property.id}`;
15:   const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
16:
17:   return (
18:     <article
19:       aria-labelledby={headingId}
20:       className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-md"
21:     >
22:       <div className="relative aspect-video w-full overflow-hidden bg-slate-200">
23:         {failedImageUrl === property.imageUrl ? (
24:           <div
25:             role="img"
26:             aria-label={`Property photo unavailable. ${property.imageAlt}`}
27:             className="relative flex h-full w-full items-center justify-center"
28:           >
29:             <svg
30:               aria-hidden="true"
31:               focusable="false"
32:               viewBox="0 0 800 450"
33:               preserveAspectRatio="none"
34:               className="absolute inset-0 h-full w-full"
35:             >
36:               <rect width="800" height="450" fill="#e2e8f0" />
37:             </svg>
38:             <span
39:               aria-hidden="true"
40:               className="relative px-4 text-center font-semibold text-slate-700"
41:             >
42:               Property Photo Unavailable
43:             </span>
44:           </div>
45:         ) : (
46:           <Image
47:             src={property.imageUrl}
48:             alt={property.imageAlt}
49:             width={1280}
50:             height={720}
51:             sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
52:             className="h-full w-full object-cover"
53:             onError={() => setFailedImageUrl(property.imageUrl)}
54:           />
55:         )}
56:
57:         <button
58:           type="button"
59:           onClick={onToggleFavorite}
60:           aria-pressed={isFavorite}
61:           aria-label={`${isFavorite ? "Remove" : "Add"} ${property.address} ${
62:             isFavorite ? "from" : "to"
63:           } favorites`}
64:           className="absolute right-3 top-3 z-10 rounded-full bg-white px-3 py-2 text-xl text-slate-900 shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
65:         >
66:           <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>
67:         </button>
68:       </div>
69:
70:       <div className="flex flex-1 flex-col gap-4 p-6">
71:         <div>
72:           <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
73:             Featured property
74:           </p>
75:           <h3
76:             id={headingId}
77:             className="mt-2 text-2xl font-bold text-slate-900"
78:           >
79:             {property.detailUrl ? (
80:               <Link
81:                 href={property.detailUrl}
82:                 className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-4 focus-visible:after:ring-blue-600"
83:               >
84:                 {property.address}
85:               </Link>
86:             ) : property.address}
87:           </h3>
88:           <p className="mt-1 text-slate-700">{property.city}</p>
89:           <p className="mt-3 text-xl font-bold text-slate-900">
90:             {property.price}
91:           </p>
92:         </div>
93:
94:         <ul aria-label="Property facts" className="list-disc pl-5 text-slate-700">
95:           <li>{property.bedrooms} bedrooms</li>
96:           <li>{property.bathrooms} bathrooms</li>
97:         </ul>
98:
99:         {(property.detailUrl || property.agentPhone) && (
100:           <div className="mt-auto flex flex-col gap-3">
101:             {property.detailUrl && (
102:               <Link
103:                 href={property.detailUrl}
104:                 className="relative z-10 rounded-lg bg-blue-700 px-4 py-3 text-center font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
105:               >
106:                 View details for {property.address}
107:               </Link>
108:             )}
109:
110:             {property.agentPhone && (
111:               <a
112:                 href={`tel:${property.agentPhone}`}
113:                 className="relative z-10 rounded-lg border border-blue-700 px-4 py-3 text-center font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
114:               >
115:                 Call the agent for {property.address}
116:               </a>
117:             )}
118:           </div>
119:         )}
120:       </div>
121:     </article>
122:   );
123: }
```

## src/app/layout.tsx

```text
1: import type { Metadata } from "next";
2: import { Geist, Geist_Mono } from "next/font/google";
3: import "./globals.css";
4:
5: const geistSans = Geist({
6:   variable: "--font-geist-sans",
7:   subsets: ["latin"],
8: });
9:
10: const geistMono = Geist_Mono({
11:   variable: "--font-geist-mono",
12:   subsets: ["latin"],
13: });
14:
15: export const metadata: Metadata = {
16:   title: "Neighborhood Property Listings",
17:   description: "Explore featured homes, neighborhood sponsors, and planned voice help.",
18: };
19:
20: export default function RootLayout({ children }: LayoutProps<"/">) {
21:   return (
22:     <html
23:       lang="en"
24:       className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
25:     >
26:       <body className="min-h-full flex flex-col">
27:         <a
28:           href="#main-content"
29:           className="sr-only rounded bg-white p-3 font-semibold text-blue-700 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
30:         >
31:           Skip to main content
32:         </a>
33:         {children}
34:       </body>
35:     </html>
36:   );
37: }
```

## src/app/globals.css

```text
1: @import "tailwindcss";
2:
3: :root {
4:   --background: #ffffff;
5:   --foreground: #171717;
6: }
7:
8: @theme inline {
9:   --color-background: var(--background);
10:   --color-foreground: var(--foreground);
11:   --font-sans: var(--font-geist-sans);
12:   --font-mono: var(--font-geist-mono);
13: }
14:
15: @media (prefers-color-scheme: dark) {
16:   :root {
17:     --background: #0a0a0a;
18:     --foreground: #ededed;
19:   }
20: }
21:
22: body {
23:   background: var(--background);
24:   color: var(--foreground);
25:   font-family: Arial, Helvetica, sans-serif;
26: }
```

## src/app/lab6/page.tsx

```text
1: import Lab6Sponsor from "@/components/Lab6Sponsor";
2:
3: const properties = [
4:   {
5:     "id": "d1254f88-0f50-5fef-bdd8-e9886808dc6b",
6:     "zipCode": "91101",
7:     "title": "Fictional exact ZIP property"
8:   },
9:   {
10:     "id": "673bb1d5-6601-5733-b0b5-5cdc2ea1e469",
11:     "zipCode": "91104",
12:     "title": "Fictional nearby property"
13:   },
14:   {
15:     "id": "2bf5f526-077e-54ff-bfcb-5bab65c9b4b0",
16:     "zipCode": "99999",
17:     "title": "Fictional house-message property"
18:   }
19: ];
20:
21: export default function Lab6Page() {
22:   return (
23:     <main id="main-content" className="mx-auto max-w-5xl bg-white px-5 py-10 text-slate-900">
24:       <h1 className="text-3xl font-bold text-slate-900">
25:         Contextual sponsor matching demonstration
26:       </h1>
27:       <p className="mt-4 text-slate-700">
28:         These properties and sponsors are fictional. Matches use property
29:         geography and campaign eligibility, without visitor profiling.
30:         Nearby distances are synthetic test values.
31:       </p>
32:       <div className="mt-8 grid gap-6">
33:         {properties.map((property) => (
34:           <article key={property.id}
35:             className="rounded-2xl border border-slate-300 bg-slate-50 p-5">
36:             <h2 className="text-2xl font-bold text-slate-900">
37:               {property.title}
38:             </h2>
39:             <p className="mt-2 text-slate-700">Property ZIP: {property.zipCode}</p>
40:             <Lab6Sponsor propertyId={property.id} />
41:           </article>
42:         ))}
43:       </div>
44:     </main>
45:   );
46: }
```

## next.config.ts

```text
1: import type { NextConfig } from "next";
2:
3: const nextConfig: NextConfig = {
4:   allowedDevOrigins: ["127.0.0.1"],
5:   poweredByHeader: false,
6:   output: "standalone",
7:
8:   async headers() {
9:     return [
10:       {
11:         source: "/:path*",
12:         headers: [
13:           {
14:             key: "X-Content-Type-Options",
15:             value: "nosniff",
16:           },
17:           {
18:             key: "X-Frame-Options",
19:             value: "DENY",
20:           },
21:           {
22:             key: "Referrer-Policy",
23:             value: "strict-origin-when-cross-origin",
24:           },
25:           {
26:             key: "Content-Security-Policy",
27:             value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'",
28:           },
29:         ],
30:       },
31:       {
32:         source: "/api/lab6/click",
33:         headers: [
34:           {
35:             key: "Referrer-Policy",
36:             value: "no-referrer",
37:           },
38:         ],
39:       },
40:     ];
41:   },
42: };
43:
44: export default nextConfig;
```

## scripts/lab6/start-production.mjs

```text
1: import { spawn } from "node:child_process";
2: import { cpSync, existsSync } from "node:fs";
3:
4: if (existsSync(".env.local")) {
5:   process.loadEnvFile(".env.local");
6: }
7:
8: const server = ".next/standalone/server.js";
9: if (!existsSync(server)) {
10:   console.error("Run npm run build before starting the production demo.");
11:   process.exit(1);
12: }
13:
14: const port = process.env.LAB6_PORT ?? "3002";
15: if (!/^[0-9]{4,5}$/.test(port) || Number(port) > 65535) {
16:   throw new Error("Invalid local application port.");
17: }
18:
19: cpSync(".next/static", ".next/standalone/.next/static", {
20:   recursive: true,
21: });
22: if (existsSync("public")) {
23:   cpSync("public", ".next/standalone/public", { recursive: true });
24: }
25:
26: const codespace = process.env.CODESPACE_NAME;
27: const domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
28:   ?? "app.github.dev";
29: const frontendUrl = codespace
30:   ? `https://${codespace}-${port}.${domain}`
31:   : `http://127.0.0.1:${port}`;
32:
33: const child = spawn(process.execPath, [server], {
34:   stdio: "inherit",
35:   env: {
36:     ...process.env,
37:     NODE_ENV: "production",
38:     HOSTNAME: "0.0.0.0",
39:     PORT: port,
40:     FRONTEND_URL: frontendUrl,
41:     CHAOS_DATABASE_ENABLED: "false",
42:     SECURITY_HARDENING_ENABLED: "false",
43:     SECURITY_REDIS_URL: "",
44:     TRUST_PROXY: "false",
45:   },
46: });
47:
48: child.on("error", () => {
49:   console.error("Lab 6 production demo could not start.");
50:   process.exit(1);
51: });
52: child.on("exit", (code) => process.exit(code ?? 0));
53: process.on("SIGINT", () => child.kill("SIGINT"));
54: process.on("SIGTERM", () => child.kill("SIGTERM"));
```
