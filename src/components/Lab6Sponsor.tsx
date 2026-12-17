"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  sponsorMatchResponseSchema,
  type SponsorMatchResponse,
} from "@/lib/lab6/contracts";

type State =
  | { phase: "loading" }
  | { phase: "error" }
  | { phase: "loaded"; data: SponsorMatchResponse };

export default function Lab6Sponsor({ propertyId }: { propertyId: string }) {
  const headingId = useId();
  const [state, setState] = useState<State>({ phase: "loading" });
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    void Promise.resolve().then(async () => {
      if (controller.signal.aborted) return;
      setState({ phase: "loading" });
      try {
        const params = new URLSearchParams({ propertyId });
        const response = await fetch("/api/lab6/match?" + params, {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal, AbortSignal.timeout(8000),
          ]),
        });
        if (!response.ok) throw new Error("Sponsor request failed.");
        const data = sponsorMatchResponseSchema.parse(await response.json());
        if (data.propertyId !== propertyId) {
          throw new Error("Unexpected property context.");
        }
        if (!controller.signal.aborted) setState({ phase: "loaded", data });
      } catch {
        if (!controller.signal.aborted) setState({ phase: "error" });
      }
    });
  }, [propertyId]);

  useEffect(() => {
    load();
    return () => controllerRef.current?.abort();
  }, [load]);

  useEffect(() => {
    if (state.phase !== "loaded" || state.data.status !== "matched") return;
    const controller = new AbortController();

    // Render acknowledgement, not proof of viewability or a human visitor.
    void fetch("/api/lab6/impression", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receipt: state.data.receipt }),
      signal: AbortSignal.any([
        controller.signal, AbortSignal.timeout(8000),
      ]),
      cache: "no-store",
    }).catch(() => {
      // Display remains usable if optional event delivery fails.
    });

    return () => controller.abort();
  }, [state]);

  const data = state.phase === "loaded" ? state.data : null;

  return (
    <aside aria-labelledby={headingId}
      className="mt-5 rounded-xl border border-slate-400 bg-white p-5">
      <h3 id={headingId} className="text-lg font-bold text-slate-900">
        Neighborhood partner placement
      </h3>

      <p role="status" aria-atomic="true" className="mt-2 text-slate-700">
        {state.phase === "loading"
          ? "Loading sponsor…"
          : state.phase === "error"
            ? "Sponsor loading failed."
            : data?.status === "house"
              ? "House message displayed."
              : "Sponsor loaded."}
      </p>

      {state.phase === "error" && (
        <p role="alert" className="mt-3 text-red-900">
          Sponsor could not be loaded. Please retry.
        </p>
      )}

      {data?.status === "house" && (
        <div className="mt-3">
          <p className="font-semibold text-slate-800">House message</p>
          <p className="mt-2 text-slate-700">{data.message}</p>
        </div>
      )}

      {data?.status === "matched" && (
        <div className="mt-3">
          <p className="font-bold text-slate-900">{data.disclosure}</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            {data.sponsor.name}
          </p>
          <p className="mt-2 text-slate-700">{data.sponsor.reason}</p>
          {data.sponsor.geographySource === "synthetic_fixture" && (
            <p className="mt-2 text-slate-700">
              Synthetic test distance: {data.sponsor.distanceMiles} miles.
              This is not a measured geographic distance.
            </p>
          )}
          <a href={data.clickUrl}
            rel="sponsored noopener noreferrer"
            referrerPolicy="no-referrer"
            className="mt-4 inline-block rounded bg-blue-800 px-4 py-3 font-semibold text-white focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
            {data.demonstration ? "Visit demonstration partner" : "Visit partner"}
          </a>
        </div>
      )}

      <button type="button"
        aria-disabled={state.phase === "loading"}
        onClick={() => {
          if (state.phase !== "loading") load();
        }}
        className="mt-4 block rounded border border-slate-600 px-4 py-3 font-semibold text-slate-900 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
        {state.phase === "error" ? "Retry sponsor" : "Refresh sponsor"}
      </button>
    </aside>
  );
}
