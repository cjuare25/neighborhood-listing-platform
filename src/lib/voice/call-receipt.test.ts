import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  withVoiceCallReceipt,
  type VoiceReceiptStore,
} from "./call-receipt";

const callSid = `CA${"a".repeat(32)}`;
const fallback = "<Response><Say>Unavailable.</Say><Hangup/></Response>";
const connected = "<Response><Connect/></Response>";

function fixture() {
  const rows = new Map<string, string>();

  const store: VoiceReceiptStore = {
    reserve: vi.fn(async (id: string, response: string) => {
      if (rows.has(id)) return false;
      rows.set(id, response);
      return true;
    }),
    read: vi.fn(async (id: string) => {
      const value = rows.get(id);
      if (!value) throw new Error("Receipt missing.");
      return value;
    }),
    complete: vi.fn(async (
      id: string,
      expected: string,
      response: string,
    ) => {
      if (rows.get(id) !== expected) throw new Error("Receipt changed.");
      rows.set(id, response);
    }),
  };

  return { rows, store };
}

describe("voice call reservation", () => {
  it("persists fallback before starting the provider operation", async () => {
    const { rows, store } = fixture();
    const operation = vi.fn(async () => {
      expect(rows.get(callSid)).toBe(fallback);
      return connected;
    });

    await expect(
      withVoiceCallReceipt(store, callSid, fallback, operation),
    ).resolves.toEqual({ twiml: connected, replayed: false });

    expect(rows.get(callSid)).toBe(connected);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("replays the completed response without restarting the provider", async () => {
    const { store } = fixture();
    const operation = vi.fn(async () => connected);

    await withVoiceCallReceipt(store, callSid, fallback, operation);

    await expect(
      withVoiceCallReceipt(store, callSid, fallback, operation),
    ).resolves.toEqual({ twiml: connected, replayed: true });

    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("starts only one provider operation for overlapping callbacks", async () => {
    const { rows, store } = fixture();
    let finish!: (value: string) => void;
    const work = new Promise<string>((resolve) => { finish = resolve; });
    const operation = vi.fn(() => work);

    const first = withVoiceCallReceipt(
      store, callSid, fallback, operation,
    );
    const duplicate = await withVoiceCallReceipt(
      store, callSid, fallback, operation,
    );

    expect(duplicate).toEqual({ twiml: fallback, replayed: true });
    expect(operation).toHaveBeenCalledTimes(1);
    expect(rows.size).toBe(1);

    finish(connected);
    await expect(first).resolves.toEqual({
      twiml: connected,
      replayed: false,
    });
  });

  it("does not contact the provider when reservation fails", async () => {
    const { store } = fixture();
    vi.mocked(store.reserve).mockRejectedValue(new Error("Storage down."));
    const operation = vi.fn(async () => connected);

    await expect(
      withVoiceCallReceipt(store, callSid, fallback, operation),
    ).rejects.toThrow("Storage down.");

    expect(operation).not.toHaveBeenCalled();
  });

  it("does not contact the provider when replay reading fails", async () => {
    const { store } = fixture();
    vi.mocked(store.reserve).mockResolvedValue(false);
    vi.mocked(store.read).mockRejectedValue(new Error("Receipt missing."));
    const operation = vi.fn(async () => connected);

    await expect(
      withVoiceCallReceipt(store, callSid, fallback, operation),
    ).rejects.toThrow("Receipt missing.");

    expect(operation).not.toHaveBeenCalled();
  });

  it("retains fallback after provider failure and does not retry", async () => {
    const { rows, store } = fixture();
    const operation = vi.fn(async (): Promise<string> => {
      throw new Error("Provider unavailable.");
    });

    await expect(
      withVoiceCallReceipt(store, callSid, fallback, operation),
    ).rejects.toThrow("Provider unavailable.");

    expect(rows.get(callSid)).toBe(fallback);

    await expect(
      withVoiceCallReceipt(store, callSid, fallback, operation),
    ).resolves.toEqual({ twiml: fallback, replayed: true });

    expect(operation).toHaveBeenCalledTimes(1);
    expect(store.complete).not.toHaveBeenCalled();
  });

  it("retains fallback after a save failure without repeating the provider call", async () => {
    const { store } = fixture();
    vi.mocked(store.complete).mockRejectedValue(new Error("Save failed."));
    const operation = vi.fn(async () => connected);

    await expect(
      withVoiceCallReceipt(store, callSid, fallback, operation),
    ).rejects.toThrow("Save failed.");

    await expect(
      withVoiceCallReceipt(store, callSid, fallback, operation),
    ).resolves.toEqual({ twiml: fallback, replayed: true });

    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("rejects an empty provider response and preserves fallback", async () => {
    const { rows, store } = fixture();

    await expect(
      withVoiceCallReceipt(store, callSid, fallback, async () => ""),
    ).rejects.toThrow("Voice provider returned an empty response.");

    expect(rows.get(callSid)).toBe(fallback);
    expect(store.complete).not.toHaveBeenCalled();
  });
});
