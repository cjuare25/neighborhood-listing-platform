"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import ListingExplorer from "@/components/ListingExplorer";
import type { Property } from "@/types";

const propertySchema = z.object({
  id: z.number().int().positive(),
  address: z.string().min(1),
  city: z.string().min(1),
  price: z.string().min(1),
  bedrooms: z.number().int().nonnegative(),
  bathrooms: z.number().nonnegative(),
  imageUrl: z.string().startsWith("/").refine(
    (value) => !value.startsWith("//"),
    "Expected a local image path.",
  ),
  imageAlt: z.string().min(1),
  detailUrl: z.string().optional(),
  agentPhone: z.string().optional(),
}).strict();

const responseSchema = z.object({
  properties: z.array(propertySchema).max(100),
}).strict();

export default function ListingsLoader() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback((signal: AbortSignal) => {
    const deadline = AbortSignal.timeout(8000);
    const requestSignal = AbortSignal.any([signal, deadline]);

    void fetch("/api/properties", {
      cache: "no-store",
      signal: requestSignal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Listings request failed.");
        }

        return responseSchema.parse(await response.json());
      })
      .then((result) => {
        if (!signal.aborted) {
          setProperties(result.properties);
          setError(null);
        }
      })
      .catch(() => {
        if (!signal.aborted) {
          setError(
            "Unable to load property listings right now. Please retry the connection.",
          );
        }
      })
      .finally(() => {
        if (!signal.aborted) {
          setIsLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    void load(controller.signal);

    return () => controllerRef.current?.abort();
  }, [load]);

  function retry() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsLoading(true);
    setError(null);
    void load(controller.signal);
  }

  return (
    <div>
      <p aria-live="polite" className="mb-4 text-slate-700">
        {isLoading ? "Loading property listings…" : ""}
      </p>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-red-300 bg-red-50 p-4 text-red-900"
        >
          <h3 className="font-bold">Service Temporarily Unavailable</h3>
          <p className="mt-2">{error}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-3 rounded-md bg-red-800 px-4 py-3 font-semibold text-white hover:bg-red-900 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Retry Connection
          </button>
        </div>
      )}

      <ListingExplorer
        properties={properties}
        resultsAvailable={!isLoading && !error}
      />
    </div>
  );
}
