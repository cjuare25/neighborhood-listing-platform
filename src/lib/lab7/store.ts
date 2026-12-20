import "server-only";

import brief from "../../../content/lab7/brief.json";
import publications from "../../../content/lab7/approved/publications.json";
import { selectCurrentPublication } from "./provenance";
import { offerResponseSchema, type OfferResponse } from "./contracts";

export function currentOffer(nowMs: number): OfferResponse {
  const eligible = publications
    .map((record: unknown) => selectCurrentPublication(record, brief, nowMs))
    .filter((record) => record !== null);

  // Ambiguous competing approvals require a human decision.
  if (eligible.length !== 1) {
    return {
      status: "unavailable",
      message: "No approved demonstration offer is currently available.",
    };
  }

  const record = eligible[0];
  return offerResponseSchema.parse({
    status: "published",
    disclosure: "Sponsored · Fictional classroom demonstration",
    offer: {
      id: record.id,
      text: record.text,
      sourceFacts: record.sourceFacts,
      approval: {
        status: "approved",
        approvedAt: record.approvedAt,
      },
    },
  });
}
