# Gemini accessibility and interaction review

Review this academic Next.js property-listing demonstration.
Review the supplied source; do not claim you ran the application,
a screen reader, or tests. No credentials are included.

Check semantic HTML, accessible names, keyboard behavior, focus
after updates, live announcements, asynchronous search races,
debouncing, storage failures, and independent card controls.
There are no modal dialogs; the search form must not trap focus.

For each finding, provide severity, file, explanation, and a minimal
suggested fix. Separate code findings from manual-testing suggestions.
Avoid unsupported claims about complete WCAG compliance.

Snapshot UTC: 2026-12-13T05:16:57.152889+00:00

## src/app/page.tsx

```tsx
import Image from "next/image";

import ListingsLoader from "@/components/ListingsLoader";
import SponsorLoader from "@/components/SponsorLoader";

export default function Home() {
  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-slate-100 px-6 py-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">
            Neighborhood Property Listings
          </h1>

          <p className="mt-3 text-lg text-slate-700">
            Explore homes and trusted local partners in your community.
          </p>

          <nav aria-label="Neighborhood navigation" className="mt-5">
            <a
              href="#featured-properties-heading"
              className="inline-flex items-center gap-2 rounded-lg border border-blue-700 bg-white px-4 py-2 font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Image
                src="/assets/map-pin.svg"
                alt=""
                aria-hidden="true"
                width={24}
                height={24}
                sizes="24px"
                unoptimized
              />
              Browse this neighborhood
            </a>
          </nav>
        </header>


        <ul
          aria-label="Platform features"
          className="mb-10 grid list-none gap-5 p-0 md:grid-cols-3"
        >
          <li className="rounded-xl border border-slate-300 bg-white p-6">
            <h2 className="text-xl font-semibold text-slate-900">
              Listings
            </h2>
            <p className="mt-3 text-slate-700">
              Explore featured homes and save properties to your favorites.
            </p>
            <a
              href="#featured-properties-heading"
              className="mt-4 inline-block font-semibold text-blue-700 underline focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Explore listings
            </a>
          </li>
          <li className="rounded-xl border border-slate-300 bg-white p-6">
            <h2 className="text-xl font-semibold text-slate-900">
              Neighborhood sponsors
            </h2>
            <p className="mt-3 text-slate-700">
              Discover local businesses featured as neighborhood partners.
            </p>
            <a
              href="#neighborhood-partner-heading"
              className="mt-4 inline-block font-semibold text-blue-700 underline focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Explore neighborhood sponsors
            </a>
          </li>
          <li className="rounded-xl border border-slate-300 bg-white p-6">
            <h2 className="text-xl font-semibold text-slate-900">
              Voice help
            </h2>
            <p className="mt-3 text-slate-700">
              Planned webpage integration for spoken property questions
              and leasing assistance.
            </p>
            <p className="mt-4 font-semibold text-slate-800">
              Voice help is not connected to this webpage.
            </p>
          </li>
        </ul>

        <section aria-labelledby="featured-properties-heading">
          <h2
            id="featured-properties-heading"
            className="mb-5 text-2xl font-semibold text-slate-900"
          >
            Featured properties
          </h2>

          <ListingsLoader />
        </section>

        <section
          aria-labelledby="neighborhood-partner-heading"
          className="mt-10"
        >
          <h2
            id="neighborhood-partner-heading"
            className="mb-5 text-2xl font-semibold text-slate-900"
          >
            Neighborhood partner
          </h2>

          <SponsorLoader />
        </section>
      </div>
    </main>
  );
}
```

## src/app/layout.tsx

```tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Neighborhood Property Listings",
  description: "Explore featured homes, neighborhood sponsors, and planned voice help.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a
          href="#main-content"
          className="sr-only rounded bg-white p-3 font-semibold text-blue-700 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
```

## src/app/globals.css

```css
@import "tailwindcss";

:root {
  --background: #ffffff;
  --foreground: #171717;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #0a0a0a;
    --foreground: #ededed;
  }
}

body {
  background: var(--background);
  color: var(--foreground);
  font-family: Arial, Helvetica, sans-serif;
}
```

## src/components/PropertyCard.tsx

```tsx
"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import type { PropertyCardProps } from "@/types";

export default function PropertyCard({
  property,
  isFavorite,
  onToggleFavorite,
}: PropertyCardProps) {
  const headingId = `property-title-${property.id}`;
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  return (
    <article
      aria-labelledby={headingId}
      className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-md"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-slate-200">
        {failedImageUrl === property.imageUrl ? (
          <div
            role="img"
            aria-label={`Property photo unavailable. ${property.imageAlt}`}
            className="relative flex h-full w-full items-center justify-center"
          >
            <svg
              aria-hidden="true"
              focusable="false"
              viewBox="0 0 800 450"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
            >
              <rect width="800" height="450" fill="#e2e8f0" />
            </svg>
            <span
              aria-hidden="true"
              className="relative px-4 text-center font-semibold text-slate-700"
            >
              Property Photo Unavailable
            </span>
          </div>
        ) : (
          <Image
            src={property.imageUrl}
            alt={property.imageAlt}
            width={1280}
            height={720}
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            className="h-full w-full object-cover"
            onError={() => setFailedImageUrl(property.imageUrl)}
          />
        )}

        <button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={isFavorite}
          aria-label={`${isFavorite ? "Remove" : "Add"} ${property.address} ${
            isFavorite ? "from" : "to"
          } favorites`}
          className="absolute right-3 top-3 z-10 rounded-full bg-white px-3 py-2 text-xl text-slate-900 shadow focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
            Featured property
          </p>
          <h3
            id={headingId}
            className="mt-2 text-2xl font-bold text-slate-900"
          >
            {property.detailUrl ? (
              <Link
                href={property.detailUrl}
                className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-4 focus-visible:after:ring-blue-600"
              >
                {property.address}
              </Link>
            ) : property.address}
          </h3>
          <p className="mt-1 text-slate-700">{property.city}</p>
          <p className="mt-3 text-xl font-bold text-slate-900">
            {property.price}
          </p>
        </div>

        <ul aria-label="Property facts" className="list-disc pl-5 text-slate-700">
          <li>{property.bedrooms} bedrooms</li>
          <li>{property.bathrooms} bathrooms</li>
        </ul>

        {(property.detailUrl || property.agentPhone) && (
          <div className="mt-auto flex flex-col gap-3">
            {property.detailUrl && (
              <Link
                href={property.detailUrl}
                className="relative z-10 rounded-lg bg-blue-700 px-4 py-3 text-center font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                View details for {property.address}
              </Link>
            )}

            {property.agentPhone && (
              <a
                href={`tel:${property.agentPhone}`}
                className="relative z-10 rounded-lg border border-blue-700 px-4 py-3 text-center font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Call the agent for {property.address}
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
```

## src/components/SponsorBanner.tsx

```tsx
import Image from "next/image";

import {
  isPlaceholderSponsorDestination,
  validateSponsorDestinationUrl,
} from "@/lib/sponsor-url";

import type { SponsorBannerProps } from "@/types";

export default function SponsorBanner({ sponsor }: SponsorBannerProps) {
  const validatedUrl = validateSponsorDestinationUrl({
    destinationUrl: sponsor.destinationUrl,
  });

  if (!validatedUrl.success || sponsor.status !== "APPROVED") {
    return null;
  }

  const isPlaceholder = isPlaceholderSponsorDestination(
    validatedUrl.data.destinationUrl,
  );

  const disclosureId = `sponsor-disclosure-${sponsor.id}`;
  const descriptionId = `sponsor-description-${sponsor.id}`;
  const titleId = `sponsor-title-${sponsor.id}`;

  return (
    <aside
      aria-labelledby={titleId}
      className="overflow-hidden rounded-2xl border border-amber-300 bg-amber-50 shadow-md md:grid md:grid-cols-[2fr_3fr]"
    >
      <div className="relative">
        <Image
          src={sponsor.bannerUrl}
          alt={sponsor.bannerAlt}
          width={1280}
          height={960}
          sizes="(min-width: 1024px) 410px, (min-width: 768px) 40vw, calc(100vw - 3rem)"
           loading="eager"
          className="h-52 w-full object-cover md:h-full"
        />
      </div>

      <div className="p-6">
        <p
          id={disclosureId}
          className="mb-2 text-sm font-semibold uppercase tracking-wide text-amber-900"
        >
          {isPlaceholder ? "Demonstration sponsor" : "Sponsored Partner"}
        </p>

        <h3 id={titleId} className="text-xl font-bold text-gray-950">
          {sponsor.name}
        </h3>

        <p id={descriptionId} className="mt-2 text-gray-700">
          {isPlaceholder ? (
            "Demonstration placement; no business sponsorship is implied."
          ) : (
            <>
              Local {sponsor.tier.toLowerCase()} sponsor supporting this
              neighborhood.
            </>
          )}
        </p>

        {isPlaceholder ? (
          <p className="mt-4 font-semibold text-amber-950">
            Demo sponsor — business website unavailable.
          </p>
        ) : (
          <a
            href={validatedUrl.data.destinationUrl}
            target="_blank"
            rel="sponsored noopener noreferrer"
            aria-label={`Visit sponsor: ${sponsor.name}. Sponsored Partner. Opens in a new tab.`}
            aria-describedby={`${disclosureId} ${descriptionId}`}
            className="mt-4 inline-flex rounded-lg bg-amber-900 px-4 py-2 font-semibold text-white hover:bg-amber-800 focus:outline-none focus:ring-2 focus:ring-amber-700 focus:ring-offset-2"
          >
            Visit sponsor: {sponsor.name}
          </a>
        )}
      </div>
    </aside>
  );
}
```

## src/components/SearchFilters.tsx

```tsx
"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { SearchFiltersProps } from "@/types";
import { parsePropertyQuery } from "@/lib/security/property-query";

const DEFAULT_BEDROOM_OPTIONS = [0, 1, 2, 3, 4] as const;

export default function SearchFilters({
  cities,
  onSearch,
  initialFilters,
  syncKey,
  bedroomOptions = DEFAULT_BEDROOM_OPTIONS,
}: SearchFiltersProps) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const timerRef = useRef<number | null>(null);

  const cityRef = useRef<HTMLSelectElement>(null);
  const bedroomsRef = useRef<HTMLSelectElement>(null);
  const [error, setError] = useState<{
    field: "city" | "minBedrooms";
    message: string;
  } | null>(null);

  const cityId = `${id}-city`;
  const bedroomsId = `${id}-bedrooms`;
  const errorId = `${id}-error`;
  const initialCity = cities.includes(initialFilters?.city ?? "")
    ? initialFilters?.city
    : "";
  const initialBedrooms = bedroomOptions.includes(
    initialFilters?.minBedrooms ?? 0,
  )
    ? initialFilters?.minBedrooms ?? 0
    : 0;

  useEffect(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (cityRef.current) {
      cityRef.current.value = initialFilters?.city ?? "";
    }
    if (bedroomsRef.current) {
      bedroomsRef.current.value = String(initialFilters?.minBedrooms ?? 0);
    }
  }, [initialFilters?.city, initialFilters?.minBedrooms, syncKey, cities, bedroomOptions]);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  function scheduleSearch() {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);

    timerRef.current = window.setTimeout(() => {
      if (!formRef.current) return;
      const data = new FormData(formRef.current);
      const city = data.get("city");
      const bedrooms = data.get("minBedrooms");

      if (
        typeof city !== "string"
        || typeof bedrooms !== "string"
        || (city !== "" && !cities.includes(city))
      ) return;

      try {
        const parsed = parsePropertyQuery(new URLSearchParams({
          city,
          minBedrooms: bedrooms,
        }));
        onSearch({ city: parsed.city, minBedrooms: parsed.minBedrooms });
      } catch {
        // Explicit submission displays validation errors and focuses the field.
      }
    }, 350);
  }

  const controlClass =
    "mt-2 w-full rounded-lg border border-slate-500 bg-white px-3 py-3 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    const data = new FormData(event.currentTarget);
    const city = data.get("city");
    const bedrooms = data.get("minBedrooms");

    if (typeof city !== "string" || (city !== "" && !cities.includes(city))) {
      setError({
        field: "city",
        message: "Choose a city from the available options.",
      });
      cityRef.current?.focus();
      return;
    }

    const minBedrooms = typeof bedrooms === "string" ? Number(bedrooms) : NaN;

    if (
      typeof bedrooms !== "string" ||
      bedrooms.trim() === "" ||
      !Number.isFinite(minBedrooms) ||
      !Number.isInteger(minBedrooms) ||
      !bedroomOptions.includes(minBedrooms)
    ) {
      setError({
        field: "minBedrooms",
        message: "Choose a minimum bedroom count from the available options.",
      });
      bedroomsRef.current?.focus();
      return;
    }

    setError(null);
    onSearch({ city, minBedrooms });
  }

  return (
    <form
      ref={formRef}
      aria-label="Search properties"
      onSubmit={handleSubmit}
      className="mb-6 rounded-xl border border-slate-300 bg-white p-5"
    >
      <fieldset>
        <legend className="text-lg font-semibold text-slate-900">
          Filter properties
        </legend>

        {error && (
          <p id={errorId} role="alert" className="mt-3 font-medium text-red-800">
            {error.message}
          </p>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor={cityId} className="font-medium text-slate-900">
              City
            </label>
            <select
              ref={cityRef}
              id={cityId}
              name="city"
              defaultValue={initialCity}
              onChange={() => {
                if (error?.field === "city") setError(null);
                scheduleSearch();
              }}
              aria-invalid={error?.field === "city" || undefined}
              aria-describedby={error?.field === "city" ? errorId : undefined}
              className={controlClass}
            >
              <option value="">All cities</option>
              {initialFilters?.city && !cities.includes(initialFilters.city) && (
                <option value={initialFilters.city}>
                  {initialFilters.city} (unavailable city)
                </option>
              )}
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={bedroomsId} className="font-medium text-slate-900">
              Minimum bedrooms
            </label>
            <select
              ref={bedroomsRef}
              id={bedroomsId}
              name="minBedrooms"
              defaultValue={initialBedrooms}
              onChange={() => {
                if (error?.field === "minBedrooms") setError(null);
                scheduleSearch();
              }}
              aria-invalid={error?.field === "minBedrooms" || undefined}
              aria-describedby={
                error?.field === "minBedrooms" ? errorId : undefined
              }
              className={controlClass}
            >
              {bedroomOptions.map((count) => (
                <option key={count} value={count}>
                  {count === 0 ? "Any bedroom count" : `${count}+ bedrooms`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="mt-5 rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Search properties
        </button>
      </fieldset>
    </form>
  );
}
```

## src/components/ListingExplorer.tsx

```tsx
"use client";

import { useFavorites } from "@/lib/favorites-store";
import PropertyCard from "@/components/PropertyCard";
import SearchFilters from "@/components/SearchFilters";
import type { Property, SearchFilterValues } from "@/types";

interface ListingExplorerProps {
  properties: readonly Property[];
  resultsAvailable?: boolean;
  filters: SearchFilterValues;
  cities: readonly string[];
  bedroomOptions: readonly number[];
  onSearch: (filters: SearchFilterValues) => void;
  searchKey: string;
}

export default function ListingExplorer({
  properties,
  resultsAvailable = true,
  filters,
  cities,
  bedroomOptions,
  onSearch,
  searchKey,
}: ListingExplorerProps) {
  const { favoriteIds, persistent, limitReached, toggleFavorite } = useFavorites();

  const matchingProperties = properties;

  return (
    <div>
      {!persistent && (
        <p aria-live="polite" className="mb-4 text-slate-700">
          Favorites work for this page session only because browser storage is unavailable.
        </p>
      )}
      {limitReached && (
        <p className="mb-4 text-slate-700">
          You have reached the limit of 1,000 saved properties.
        </p>
      )}

      <p className="mb-5 text-slate-700">
        Demonstration listings share an illustrative property photograph.
      </p>

      <SearchFilters
        cities={cities}
        bedroomOptions={bedroomOptions}
        onSearch={onSearch}
        initialFilters={filters}
        syncKey={searchKey}
      />

      <p role="status" hidden={!resultsAvailable} className="mb-4 font-medium text-slate-900">
        {matchingProperties.length}{" "}
        {matchingProperties.length === 1 ? "property" : "properties"} found.
        {" "}City: {filters.city || "All cities"}.
        {" "}Minimum bedrooms: {filters.minBedrooms === 0
          ? "Any bedroom count"
          : `${filters.minBedrooms}+`}.
        {matchingProperties.length === 0 &&
          " Try another city or a lower minimum bedroom count."}
      </p>

      {!resultsAvailable ? null : matchingProperties.length > 0 ? (
        <ul
          aria-label="Property listings"
          className="grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 lg:grid-cols-3"
        >
          {matchingProperties.map((property) => (
            <li key={property.id} className="min-w-0">
              <PropertyCard
                property={property}
                isFavorite={favoriteIds.includes(property.id)}
                onToggleFavorite={() => toggleFavorite(property.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-slate-300 bg-white p-5 text-slate-700">
          No properties match these filters. Try another city or a lower
          minimum bedroom count.
        </p>
      )}
    </div>
  );
}
```

## src/components/ListingsLoader.tsx

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ListingExplorer from "@/components/ListingExplorer";
import { sampleFilterOptions } from "@/data/filters";
import {
  filtersResponseSchema,
  propertiesResponseSchema,
} from "@/lib/contracts/catalog";
import {
  clearedListingSearchUrl,
  listingSearchUrl,
  propertyRequestUrl,
  readListingSearch,
} from "@/lib/search-url";
import type { Property, SearchFilterValues } from "@/types";

async function requestJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { cache: "no-store", signal });
  if (!response.ok) throw new Error("Catalog request failed.");
  return response.json();
}

export default function ListingsLoader() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [filters, setFilters] = useState(() => readListingSearch(""));
  const [options, setOptions] = useState(sampleFilterOptions);
  const [searchKey, setSearchKey] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback((search: string, signal: AbortSignal) => {
    const requestSignal = AbortSignal.any([
      signal, AbortSignal.timeout(8000),
    ]);

    void Promise.resolve()
      .then(() => {
        if (signal.aborted) return null;
        setIsLoading(true);
        setError(null);

        const parsed = readListingSearch(search);
        setFilters(parsed);
        setSearchKey(search);

        return Promise.all([
          requestJson(propertyRequestUrl(search), requestSignal),
          requestJson("/api/filters", requestSignal),
        ]);
      })
      .then((result) => {
        if (!result || signal.aborted) return;

        const listings = propertiesResponseSchema.parse(result[0]);
        const configuration = filtersResponseSchema.parse(result[1]);
        setProperties(listings.properties);
        setOptions((current) =>
          JSON.stringify(current) === JSON.stringify(configuration.filters)
            ? current
            : configuration.filters,
        );
      })
      .catch(() => {
        if (!signal.aborted) {
          setError(
            "Unable to load property listings right now. Please retry the connection.",
          );
        }
      })
      .finally(() => {
        if (!signal.aborted) setIsLoading(false);
      });
  }, []);

  const startRequest = useCallback((search: string) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    load(search, controller.signal);
  }, [load]);

  useEffect(() => {
    startRequest(window.location.search);

    function onHistoryChange() {
      startRequest(window.location.search);
    }

    window.addEventListener("popstate", onHistoryChange);
    return () => {
      window.removeEventListener("popstate", onHistoryChange);
      controllerRef.current?.abort();
    };
  }, [startRequest]);

  function navigate(url: string) {
    const current = window.location.pathname
      + window.location.search + window.location.hash;

    if (url !== current) window.history.pushState(null, "", url);
    startRequest(window.location.search);
  }

  function search(next: SearchFilterValues) {
    try {
      navigate(listingSearchUrl(window.location.href, next));
    } catch {
      setError("Search link contains invalid filters. Clear the filters and try again.");
      setIsLoading(false);
    }
  }

  return (
    <div>
      <p aria-live="polite" className="mb-4 text-slate-700">
        {isLoading ? "Loading property listings…" : ""}
      </p>

      {error && (
        <div role="alert" className="mb-6 rounded-lg border border-red-300 bg-red-50 p-4 text-red-900">
          <h3 className="font-bold">Service Temporarily Unavailable</h3>
          <p className="mt-2">{error}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => startRequest(window.location.search)}
              className="rounded-md bg-red-800 px-4 py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => navigate(clearedListingSearchUrl(window.location.href))}
              className="rounded-md border border-red-800 bg-white px-4 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Clear search filters
            </button>
          </div>
        </div>
      )}

      {(filters.minPrice > 0 || filters.propertyType !== "all") && (
        <p className="mb-3 text-slate-700">
          Additional URL filters: minimum price{" "}
          {filters.minPrice.toLocaleString("en-US", {
            style: "currency", currency: "USD", maximumFractionDigits: 0,
          })}; property type {filters.propertyType}.
        </p>
      )}

      <ListingExplorer
        properties={properties}
        resultsAvailable={!isLoading && !error}
        filters={filters}
        cities={options.cities}
        bedroomOptions={options.minBedrooms}
        onSearch={search}
        searchKey={searchKey}
      />
    </div>
  );
}
```

## src/components/SponsorLoader.tsx

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import SponsorBanner from "@/components/SponsorBanner";
import { sponsorsResponseSchema } from "@/lib/contracts/catalog";
import type { Sponsor } from "@/types";

export default function SponsorLoader() {
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback((signal: AbortSignal) => {
    void fetch("/api/sponsors", {
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Sponsor request failed.");
        return sponsorsResponseSchema.parse(await response.json());
      })
      .then((result) => {
        if (!signal.aborted) {
          setSponsors(result.sponsors);
          setError(false);
        }
      })
      .catch(() => {
        if (!signal.aborted) setError(true);
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    load(controller.signal);
    return () => controllerRef.current?.abort();
  }, [load]);

  function retry() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    load(controller.signal);
  }

  return (
    <div>
      <p aria-live="polite" className="mb-3 text-slate-700">
        {loading ? "Loading neighborhood partners…" : ""}
      </p>

      {error && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-900">
          <p>Neighborhood partners could not be loaded. Please retry.</p>
          <button
            type="button"
            disabled={loading}
            onClick={retry}
            className="mt-3 rounded-md bg-red-800 px-4 py-3 font-semibold text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            {loading ? "Retrying neighborhood partners…" : "Retry neighborhood partners"}
          </button>
        </div>
      )}

      {!loading && !error && sponsors.length === 0 && (
        <p className="text-slate-700">
          No neighborhood partner is currently available.
        </p>
      )}

      {!loading && !error && sponsors.map((sponsor) => (
        <SponsorBanner key={sponsor.id} sponsor={sponsor} />
      ))}
    </div>
  );
}
```

## src/lib/favorites-store.ts

```tsx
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

```tsx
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

```tsx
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

## src/types/index.ts

```tsx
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
