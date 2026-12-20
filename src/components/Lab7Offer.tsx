"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  isPublicOfferCurrent,
  offerResponseSchema,
  type OfferResponse,
} from "@/lib/lab7/contracts";

type State =
  | { phase: "loading" }
  | { phase: "error" }
  | { phase: "loaded"; data: OfferResponse };

const unavailable: OfferResponse = {
  status: "unavailable",
  message: "No approved demonstration offer is currently available.",
};

export default function Lab7Offer() {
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
        const response = await fetch("/api/lab7/offer", {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal, AbortSignal.timeout(8000),
          ]),
        });
        if (!response.ok) throw new Error("Offer request failed.");

        let data = offerResponseSchema.parse(await response.json());
        if (
          data.status === "published"
          && !isPublicOfferCurrent(data.offer, Date.now())
        ) {
          data = unavailable;
        }
        if (!controller.signal.aborted) {
          setState({ phase: "loaded", data });
        }
      } catch {
        if (!controller.signal.aborted) setState({ phase: "error" });
      }
    });
  }, []);

  useEffect(() => {
    load();
    return () => controllerRef.current?.abort();
  }, [load]);

  useEffect(() => {
    if (state.phase !== "loaded" || state.data.status !== "published") return;

    const record = state.data.offer;
    let timer: ReturnType<typeof setTimeout>;

    function checkExpiration() {
      clearTimeout(timer);
      const remaining = Date.parse(record.sourceFacts.endsAt) - Date.now();
      if (remaining <= 0) {
        setState({ phase: "loaded", data: unavailable });
      } else {
        timer = setTimeout(checkExpiration, Math.min(remaining, 60_000));
      }
    }

    timer = setTimeout(checkExpiration, 0);
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkExpiration();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [state]);

  const data = state.phase === "loaded" ? state.data : null;

  return (
    <aside aria-labelledby={headingId}
      className="rounded-xl border border-slate-400 bg-white p-6 text-slate-900">
      <h2 id={headingId} className="text-2xl font-bold">
        Reviewed demonstration offer
      </h2>

      <p role="status" aria-atomic="true" className="mt-3">
        {state.phase === "loading"
          ? "Loading approved copy…"
          : state.phase === "error"
            ? "Offer loading failed."
            : data?.status === "published"
              ? "Approved demonstration copy loaded."
              : "No approved offer displayed."}
      </p>

      {state.phase === "error" && (
        <p role="alert" className="mt-3 text-red-900">
          The offer could not be loaded. Please retry.
        </p>
      )}

      {data?.status === "unavailable" && (
        <p className="mt-4">{data.message}</p>
      )}

      {data?.status === "published" && (
        <div className="mt-5">
          <p className="font-bold">{data.disclosure}</p>
          <p className="mt-3 text-lg">{data.offer.text}</p>
          <p className="mt-3 font-semibold">
            Fictional, non-redeemable classroom offer.
          </p>

          <dl className="mt-5 space-y-3">
            <div>
              <dt className="font-semibold">Business in the fictional brief</dt>
              <dd>{data.offer.sourceFacts.businessName}</dd>
            </div>
            <div>
              <dt className="font-semibold">Source offer</dt>
              <dd>{data.offer.sourceFacts.offer}</dd>
            </div>
            <div>
              <dt className="font-semibold">Fictional address</dt>
              <dd>{data.offer.sourceFacts.address}</dd>
            </div>
            <div>
              <dt className="font-semibold">Starts, UTC</dt>
              <dd><time dateTime={data.offer.sourceFacts.startsAt}>
                {data.offer.sourceFacts.startsAt}
              </time></dd>
            </div>
            <div>
              <dt className="font-semibold">Ends, exclusive, UTC</dt>
              <dd><time dateTime={data.offer.sourceFacts.endsAt}>
                {data.offer.sourceFacts.endsAt}
              </time></dd>
            </div>
            <div>
              <dt className="font-semibold">Copy approval</dt>
              <dd>Approved on <time dateTime={data.offer.approval.approvedAt}>
                {data.offer.approval.approvedAt}
              </time></dd>
            </div>
          </dl>

          <p className="mt-5">
            Source: the human-reviewed fictional classroom brief.
            No real business sponsorship is implied.
            The example.com destination is a placeholder and is not linked.
          </p>
        </div>
      )}

      <button type="button"
        aria-disabled={state.phase === "loading"}
        onClick={() => {
          if (state.phase !== "loading") load();
        }}
        className="mt-5 rounded border border-slate-700 px-4 py-3 font-semibold focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
        {state.phase === "error" ? "Retry offer" : "Refresh offer"}
      </button>
    </aside>
  );
}
