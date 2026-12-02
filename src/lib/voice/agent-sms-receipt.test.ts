import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  withAgentSmsReceipt,
  type AgentSmsReceiptStore,
} from "./agent-sms-receipt";

const callId = "11111111-1111-4111-8111-111111111111";
const messageSid = `SM${"a".repeat(32)}`;
const accepted = {
  status: "accepted",
  messageSid,
  providerStatus: "queued",
};

type Receipt = {
  status: "reserved" | "accepted" | "unconfirmed";
  messageSid?: string;
};

function fixture() {
  const rows = new Map<string, Receipt>();

  const store: AgentSmsReceiptStore = {
    reserve: vi.fn(async (id: string) => {
      if (rows.has(id)) return false;
      rows.set(id, { status: "reserved" });
      return true;
    }),
    accept: vi.fn(async (id: string, sid: string) => {
      if (rows.get(id)?.status !== "reserved") {
        throw new Error("Reservation unavailable.");
      }
      rows.set(id, { status: "accepted", messageSid: sid });
    }),
    unconfirmed: vi.fn(async (id: string) => {
      if (rows.get(id)?.status === "reserved") {
        rows.set(id, { status: "unconfirmed" });
      }
    }),
  };

  return { rows, store };
}

describe("SMS submission reservation", () => {
  it("reserves before submission and saves API acceptance", async () => {
    const { rows, store } = fixture();

    const result = await withAgentSmsReceipt(store, callId, async () => {
      expect(rows.get(callId)?.status).toBe("reserved");
      return accepted;
    });

    expect(result).toEqual(accepted);
    expect(rows.get(callId)).toEqual({
      status: "accepted",
      messageSid,
    });
  });

  it("does not resubmit an accepted call", async () => {
    const { store } = fixture();
    const operation = vi.fn(async () => accepted);

    await withAgentSmsReceipt(store, callId, operation);

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).resolves.toEqual({ status: "duplicate" });

    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("submits once when notifications overlap", async () => {
    const { store } = fixture();
    let finish!: (value: unknown) => void;
    const pending = new Promise<unknown>((resolve) => { finish = resolve; });
    const operation = vi.fn(() => pending);

    const first = withAgentSmsReceipt(store, callId, operation);
    const duplicate = await withAgentSmsReceipt(store, callId, operation);

    expect(duplicate).toEqual({ status: "duplicate" });
    expect(operation).toHaveBeenCalledTimes(1);

    finish(accepted);
    await expect(first).resolves.toEqual(accepted);
  });

  it("does not submit when reservation storage fails", async () => {
    const { store } = fixture();
    vi.mocked(store.reserve).mockRejectedValue(new Error("Storage down."));
    const operation = vi.fn(async () => accepted);

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).rejects.toThrow("Storage down.");

    expect(operation).not.toHaveBeenCalled();
  });

  it("retains an unconfirmed outcome after submission failure", async () => {
    const { rows, store } = fixture();
    const operation = vi.fn(async () => {
      throw new Error("Submission timed out.");
    });

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).rejects.toThrow("Submission timed out.");

    expect(rows.get(callId)?.status).toBe("unconfirmed");

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).resolves.toEqual({ status: "duplicate" });

    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("does not resubmit when acceptance could not be saved", async () => {
    const { rows, store } = fixture();
    vi.mocked(store.accept).mockRejectedValue(new Error("Save failed."));
    const operation = vi.fn(async () => accepted);

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).rejects.toThrow("Save failed.");

    expect(rows.get(callId)?.status).toBe("unconfirmed");

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).resolves.toEqual({ status: "duplicate" });

    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("keeps the reservation if saving the uncertain outcome also fails", async () => {
    const { rows, store } = fixture();
    vi.mocked(store.unconfirmed).mockRejectedValue(new Error("Storage down."));
    const operation = vi.fn(async () => {
      throw new Error("Submission timed out.");
    });

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).rejects.toThrow("Submission timed out.");

    expect(rows.get(callId)?.status).toBe("reserved");

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).resolves.toEqual({ status: "duplicate" });

    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("rejects an invalid provider acceptance result", async () => {
    const { rows, store } = fixture();

    await expect(
      withAgentSmsReceipt(store, callId, async () => ({
        status: "accepted",
        messageSid: "invalid",
      })),
    ).rejects.toThrow("SMS submission was not confirmed.");

    expect(rows.get(callId)?.status).toBe("unconfirmed");
    expect(store.accept).not.toHaveBeenCalled();
  });

  it("rejects invalid call IDs before accessing storage", async () => {
    const { store } = fixture();
    const operation = vi.fn(async () => accepted);

    await expect(
      withAgentSmsReceipt(store, "invalid", operation),
    ).rejects.toThrow("Invalid SMS receipt input.");

    expect(store.reserve).not.toHaveBeenCalled();
    expect(operation).not.toHaveBeenCalled();
  });

  it("does not downgrade acceptance after a lost database acknowledgment", async () => {
    const { rows, store } = fixture();
    vi.mocked(store.accept).mockImplementation(async (id, sid) => {
      rows.set(id, { status: "accepted", messageSid: sid });
      throw new Error("Acknowledgment lost.");
    });
    const operation = vi.fn(async () => accepted);

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).rejects.toThrow("Acknowledgment lost.");

    expect(rows.get(callId)?.status).toBe("accepted");

    await expect(
      withAgentSmsReceipt(store, callId, operation),
    ).resolves.toEqual({ status: "duplicate" });

    expect(operation).toHaveBeenCalledTimes(1);
  });
});
