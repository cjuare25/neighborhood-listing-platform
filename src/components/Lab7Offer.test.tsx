// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Lab7Offer from "./Lab7Offer";

const NOW = Date.parse("2026-12-20T12:00:00.000Z");

function published() {
  return {
    status: "published",
    disclosure: "Sponsored · Fictional classroom demonstration",
    offer: {
      id: "test-publication",
      text: "Echo Demo Coffee: 10% off drip coffee. Fictional classroom offer.",
      sourceFacts: {
        demonstration: true,
        businessName: "Echo Demo Coffee",
        offer: "10% off drip coffee",
        address: "100 Example Way, Example City (fictional)",
        startsAt: "2026-12-01T00:00:00.000Z",
        endsAt: "2028-01-01T00:00:00.000Z",
        destinationUrl: "https://example.com/lab7-coffee",
      },
      approval: {
        status: "approved",
        approvedAt: "2026-12-19T12:00:00.000Z",
      },
    },
  };
}

async function mountResponse(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(
    JSON.stringify(body),
    { status, headers: { "Content-Type": "application/json" } },
  ));
  vi.stubGlobal("fetch", fetchMock);

  await act(async () => {
    render(<Lab7Offer />);
  });
  return fetchMock;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Lab 7 copy display", () => {
  it("discloses approved fictional copy and shows its source facts", async () => {
    const body = published();
    const fetchMock = await mountResponse(body);

    expect(screen.getByText(body.disclosure)).toBeTruthy();
    expect(screen.getByText(body.offer.text)).toBeTruthy();
    expect(screen.getByText(body.offer.sourceFacts.address)).toBeTruthy();
    expect(screen.getByText("Fictional, non-redeemable classroom offer."))
      .toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/lab7/offer",
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("keeps a mounted loading announcement while the request is pending", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
    await act(async () => {
      render(<Lab7Offer />);
    });

    expect(screen.getByRole("status").textContent)
      .toBe("Loading approved copy…");
    expect(screen.getByRole("button").getAttribute("aria-disabled"))
      .toBe("true");
  });

  it("rejects a response marked draft", async () => {
    const body = published();
    body.offer.approval.status = "draft";
    await mountResponse(body);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByText(body.offer.text)).toBeNull();
  });

  it("rejects copy with 120 characters", async () => {
    const body = published();
    body.offer.text = "X".repeat(120);
    await mountResponse(body);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByText(body.offer.text)).toBeNull();
  });

  it("does not render an already expired offer", async () => {
    const body = published();
    body.offer.sourceFacts.endsAt = new Date(NOW).toISOString();
    await mountResponse(body);

    expect(screen.queryByText(body.offer.text)).toBeNull();
    expect(screen.getByRole("status").textContent)
      .toBe("No approved offer displayed.");
  });

  it("removes copy at the end instant without a page reload", async () => {
    const body = published();
    body.offer.sourceFacts.endsAt = new Date(NOW + 2000).toISOString();
    await mountResponse(body);
    expect(screen.getByText(body.offer.text)).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(screen.queryByText(body.offer.text)).toBeNull();
    expect(screen.getByRole("status").textContent)
      .toBe("No approved offer displayed.");
  });

  it("provides an error announcement and retry control after a server failure", async () => {
    await mountResponse({ error: "Temporarily unavailable" }, 503);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry offer" })).toBeTruthy();
  });
});
