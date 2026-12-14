# Supplemental source for Gemini review

## src/lib/favorites-store.ts
```ts
"use client";

import { useSyncExternalStore } from "react";

export const FAVORITES_KEY = "neighborhood:favorites:v1";

export function decodeFavoriteIds(raw: string | null): number[] {
  if (!raw || raw.length > 20_000) return [];

  try {
    const value: unknown = JSON.parse(raw);
    if (
      !Array.isArray(value)
      || value.length > 1000
      || !value.every((id: unknown) =>
        typeof id === "number" && Number.isSafeInteger(id) && id > 0,
      )
    ) return [];

    return [...new Set(value as number[])];
  } catch {
    return [];
  }
}

interface Snapshot {
  ids: readonly number[];
  persistent: boolean;
}

const initial: Snapshot = { ids: [], persistent: true };
let snapshot = initial;
let lastRaw: string | null | undefined;
let memoryOnly = false;
const listeners = new Set<() => void>();

function getSnapshot(): Snapshot {
  if (typeof window === "undefined") return initial;
  if (memoryOnly) return snapshot;

  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (raw !== lastRaw) {
      lastRaw = raw;
      snapshot = { ids: decodeFavoriteIds(raw), persistent: true };
    }
  } catch {
    memoryOnly = true;
    snapshot = { ids: snapshot.ids, persistent: false };
  }

  return snapshot;
}

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  function onStorage(event: StorageEvent) {
    if (event.key === FAVORITES_KEY || event.key === null) notify();
  }

  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function toggleFavorite(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) return;

  const current = getSnapshot();
  const exists = current.ids.includes(id);
  if (!exists && current.ids.length >= 1000) return;

  const ids = exists
    ? current.ids.filter((value) => value !== id)
    : [...current.ids, id];

  if (!memoryOnly) {
    try {
      const raw = JSON.stringify(ids);
      window.localStorage.setItem(FAVORITES_KEY, raw);
      lastRaw = raw;
    } catch {
      memoryOnly = true;
    }
  }

  snapshot = { ids, persistent: !memoryOnly };
  notify();
}

export function useFavorites() {
  const current = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => initial,
  );

  return {
    favoriteIds: current.ids,
    persistent: current.persistent,
    limitReached: current.ids.length >= 1000,
    toggleFavorite,
  };
}

```

## src/lib/search-url.ts
```ts
import { parsePropertyQuery } from "./security/property-query";

export const listingParameterNames = [
  "city", "minBedrooms", "minPrice", "propertyType",
] as const;

export function readListingSearch(search: string) {
  const source = new URLSearchParams(search);
  const supported = new URLSearchParams();

  for (const name of listingParameterNames) {
    for (const value of source.getAll(name)) {
      supported.append(name, value);
    }
  }

  return parsePropertyQuery(supported);
}

export function propertyRequestUrl(search: string) {
  const filters = readListingSearch(search);
  const params = new URLSearchParams();

  if (filters.city) params.set("city", filters.city);
  if (filters.minBedrooms) {
    params.set("minBedrooms", String(filters.minBedrooms));
  }
  if (filters.minPrice) params.set("minPrice", String(filters.minPrice));
  if (filters.propertyType !== "all") {
    params.set("propertyType", filters.propertyType);
  }

  const query = params.toString();
  return "/api/properties" + (query ? "?" + query : "");
}

export function listingSearchUrl(
  href: string,
  filters: { city: string; minBedrooms: number },
) {
  const url = new URL(href);
  url.searchParams.delete("city");
  url.searchParams.delete("minBedrooms");

  if (filters.city) url.searchParams.set("city", filters.city);
  if (filters.minBedrooms) {
    url.searchParams.set("minBedrooms", String(filters.minBedrooms));
  }

  readListingSearch(url.search);
  return url.pathname + url.search + url.hash;
}

export function clearedListingSearchUrl(href: string) {
  const url = new URL(href);
  for (const name of listingParameterNames) url.searchParams.delete(name);
  return url.pathname + url.search + url.hash;
}

```

## src/lib/contracts/catalog.ts
```ts
import { z } from "zod";
import { validateSponsorDestinationUrl } from "../sponsor-url";

const localPath = z.string().min(1).refine(
  (value) => value.startsWith("/")
    && !value.startsWith("//")
    && !/[\\\s]/.test(value),
  "Expected a local path without whitespace or backslashes.",
);

export const sponsorTierSchema = z.enum(["SILVER", "GOLD", "PLATINUM"]);
export const sponsorStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);

export const propertySchema = z.object({
  id: z.number().int().positive(),
  address: z.string().trim().min(1),
  city: z.string().trim().min(1),
  price: z.string().min(1),
  bedrooms: z.number().int().nonnegative(),
  bathrooms: z.number().nonnegative(),
  imageUrl: localPath,
  imageAlt: z.string().trim().min(1),
  detailUrl: localPath.optional(),
  agentPhone: z.string().regex(/^\+[1-9]\d{7,14}$/).optional(),
}).strict();

export const sponsorSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1),
  tier: sponsorTierSchema,
  destinationUrl: z.string().refine(
    (value) => validateSponsorDestinationUrl({
      destinationUrl: value,
    }).success,
    "Expected an approved HTTPS destination format.",
  ),
  bannerUrl: localPath,
  bannerAlt: z.string().trim().min(1),
  status: sponsorStatusSchema,
}).strict();

export const propertiesResponseSchema = z.object({
  properties: z.array(propertySchema).max(50),
}).strict();

export const sponsorsResponseSchema = z.object({
  sponsors: z.array(sponsorSchema).max(1),
}).strict();

export const filterOptionsSchema = z.object({
  cities: z.array(z.string().trim().min(1).max(100)).min(1).max(100)
    .refine((values) => new Set(values).size === values.length),
  minBedrooms: z.array(z.number().int().min(0).max(4)).min(1).max(5)
    .refine((values) => new Set(values).size === values.length),
  propertyTypes: z.array(
    z.enum(["all", "single-family", "condo", "townhouse"]),
  ).min(1).max(4)
    .refine((values) => new Set(values).size === values.length),
}).strict();

export const filtersResponseSchema = z.object({
  filters: filterOptionsSchema,
}).strict();

```

## src/lib/security/property-query.ts
```ts
import { z } from "zod";

const querySchema = z.object({
  minPrice: z.string()
    .regex(/^(0|[1-9][0-9]*)$/)
    .transform(Number)
    .pipe(z.number().int().min(0).max(100_000_000)),
  propertyType: z.enum(["all", "single-family", "condo", "townhouse"]),
  city: z.string().max(100).refine(
    (value) => Array.from(value).every((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    }),
    "City must not contain control characters.",
  ).transform((value) => value.trim()),
  minBedrooms: z.enum(["0", "1", "2", "3", "4"]).transform(Number),
}).strict();

export function parsePropertyQuery(params: URLSearchParams) {
  const allowed = new Set(["minPrice", "propertyType", "city", "minBedrooms"]);

  for (const key of params.keys()) {
    if (!allowed.has(key) || params.getAll(key).length !== 1) {
      throw new Error("Unsupported or repeated query parameter.");
    }
  }

  return querySchema.parse({
    minPrice: params.get("minPrice") ?? "0",
    propertyType: params.get("propertyType") ?? "all",
    city: params.get("city") ?? "",
    minBedrooms: params.get("minBedrooms") ?? "0",
  });
}

```

## src/lib/sponsor-url.ts
```ts
import { z } from "zod";

const rawIpv4Pattern = /^(?:\d{1,3}\.){3}\d{1,3}$/;

const sponsorUrlSchema = z
  .string()
  .trim()
  .min(1, "Sponsor URL is required.")
  .superRefine((value, context) => {
    let parsedUrl: URL;

    try {
      parsedUrl = new URL(value);
    } catch {
      context.addIssue({
        code: "custom",
        message: "Sponsor URL must be a valid absolute URL.",
      });
      return;
    }

    if (parsedUrl.protocol !== "https:") {
      context.addIssue({
        code: "custom",
        message: "Sponsor URL must use HTTPS.",
      });
      return;
    }

    const hostname = parsedUrl.hostname.replace(/^\[|\]$/g, "");

    if (rawIpv4Pattern.test(hostname) || hostname.includes(":")) {
      context.addIssue({
        code: "custom",
        message: "Sponsor URL cannot use a raw IP address.",
      });
      return;
    }

    if (hostname === "localhost" || !hostname.includes(".")) {
      context.addIssue({
        code: "custom",
        message: "Sponsor URL must use a public hostname.",
      });
      return;
    }

    if (parsedUrl.username || parsedUrl.password) {
      context.addIssue({
        code: "custom",
        message: "Sponsor URL cannot contain embedded credentials.",
      });
    }
  });

export const sponsorDestinationInputSchema = z.object({
  destinationUrl: sponsorUrlSchema,
});

export type SponsorUrlValidationResult =
  | {
      success: true;
      data: {
        destinationUrl: string;
      };
    }
  | {
      success: false;
      error: {
        code: "INVALID_SPONSOR_URL";
        field: "destinationUrl";
        issues: Array<{
          path: string;
          message: string;
        }>;
      };
    };

export function validateSponsorDestinationUrl(
  input: unknown,
): SponsorUrlValidationResult {
  const result = sponsorDestinationInputSchema.safeParse(input);

  if (result.success) {
    return {
      success: true,
      data: result.data,
    };
  }

  return {
    success: false,
    error: {
      code: "INVALID_SPONSOR_URL",
      field: "destinationUrl",
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join(".") || "destinationUrl",
        message: issue.message,
      })),
    },
  };
}

/**
 * Classifies documentation placeholders, not business legitimacy.
 * Callers must still validate the URL before rendering a link.
 */
export function isPlaceholderSponsorDestination(value: string): boolean {
  try {
    const hostname = new URL(value).hostname
      .toLowerCase()
      .replace(/\.$/, "");

    return ["example.com", "example.net", "example.org"].some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
    );
  } catch {
    return false;
  }
}

```

## src/data/filters.ts
```ts
import { filterOptionsSchema } from "@/lib/contracts/catalog";

export const sampleFilterOptions = filterOptionsSchema.parse({
  cities: ["Long Beach, CA", "Los Angeles, CA", "Pasadena, CA"],
  minBedrooms: [0, 1, 2, 3, 4],
  propertyTypes: ["all", "single-family", "condo", "townhouse"],
});

```

## src/types/index.ts
```ts
// Compile-time types are inferred from shared runtime contracts.
import type { z } from "zod";
import type {
  propertySchema,
  sponsorSchema,
  sponsorStatusSchema,
  sponsorTierSchema,
} from "@/lib/contracts/catalog";

export type Property = z.infer<typeof propertySchema>;
export type Sponsor = z.infer<typeof sponsorSchema>;
export type SponsorTier = z.infer<typeof sponsorTierSchema>;
export type SponsorStatus = z.infer<typeof sponsorStatusSchema>;

export interface PropertyCardProps {
  property: Property;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

export interface SponsorBannerProps {
  sponsor: Sponsor;
}

export interface SearchFilterValues {
  /** Empty means all cities; otherwise validate against supplied cities. */
  city: string;
  /** Validate as a finite, nonnegative integer; zero means no minimum. */
  minBedrooms: number;
}

export interface SearchFiltersProps {
  cities: readonly string[];
  onSearch: (filters: SearchFilterValues) => void;
  /** Initial values only; subsequent changes do not reset the form. */
  initialFilters?: Partial<SearchFilterValues>;
  syncKey?: string;
  bedroomOptions?: readonly number[];
}

```
