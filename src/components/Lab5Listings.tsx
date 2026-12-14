"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { listingsResponseSchema } from "@/lib/lab5/contracts";

type Properties = z.infer<typeof listingsResponseSchema>["properties"];
type State =
  | { phase: "loading" }
  | { phase: "loaded"; properties: Properties }
  | { phase: "error" };

export default function Lab5Listings() {
  const [state, setState] = useState<State>({ phase: "loading" });
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    void Promise.resolve()
      .then(() => {
        if (controller.signal.aborted) return null;
        setState({ phase: "loading" });
        return fetch("/api/lab5/properties", {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal, AbortSignal.timeout(8000),
          ]),
        });
      })
      .then(async (response) => {
        if (!response) return null;
        if (!response.ok) throw new Error("Listing request failed.");
        return listingsResponseSchema.parse(await response.json());
      })
      .then((result) => {
        if (result && !controller.signal.aborted) {
          setState({ phase: "loaded", properties: result.properties });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ phase: "error" });
      });
  }, []);

  useEffect(() => {
    load();
    return () => controllerRef.current?.abort();
  }, [load]);

  const properties = state.phase === "loaded" ? state.properties : [];
  const loading = state.phase === "loading";
  const price = new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", maximumFractionDigits: 2,
  });

  return (
    <section aria-labelledby="lab5-listings-heading">
      <h2 id="lab5-listings-heading" className="text-2xl font-bold">
        Available approved properties
      </h2>

      <button
        type="button"
        aria-controls="lab5-results"
        aria-disabled={loading}
        onClick={() => { if (!loading) load(); }}
        className="my-4 rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
      >
        Reload listings
      </button>

      <div id="lab5-results">
        <p role="status" aria-live="polite" aria-atomic="true" className="mb-4">
          {loading ? "Loading approved listings…" : state.phase === "loaded"
            ? `${properties.length} ${properties.length === 1 ? "property" : "properties"} available.`
            : ""}
        </p>

        {state.phase === "error" && (
          <div role="alert" className="rounded-lg border border-red-800 bg-red-50 p-4 text-red-900">
            Listings could not be loaded. Please reload.
          </div>
        )}

        {state.phase === "loaded" && properties.length === 0 && (
          <p>No approved properties are available yet.</p>
        )}

        {state.phase === "loaded" && properties.length > 0 && (
          <ul aria-label="Approved property listings" className="grid list-none gap-6 p-0 md:grid-cols-2">
            {properties.map((property) => (
              <li key={property.id}>
                <article
                  aria-labelledby={`lab5-property-${property.id}`}
                  className="h-full rounded-xl border border-slate-300 bg-white p-6"
                >
                  <h3 id={`lab5-property-${property.id}`} className="text-xl font-bold">
                    {property.address}
                  </h3>
                  <p className="my-3 text-lg font-semibold">{price.format(property.price)}</p>
                  <dl className="grid grid-cols-2 gap-2">
                    <dt>Bedrooms</dt><dd>{property.bedrooms}</dd>
                    <dt>Bathrooms</dt><dd>{property.bathrooms}</dd>
                    <dt>Square feet</dt><dd>{property.square_feet.toLocaleString("en-US")}</dd>
                  </dl>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
