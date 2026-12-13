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
