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
