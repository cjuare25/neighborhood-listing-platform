import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { AgentSmsReceiptStore } from "./agent-sms-receipt";

import {
  AGENT_UNAVAILABLE_MESSAGE,
  sendAgentUnavailableSms,
  SMS_TIMEOUT_MS,
} from "./agent-unavailable-sms";

const input = {
  callId: "11111111-1111-4111-8111-111111111111",
  to: "+15551234567",
  outcome: "no-answer" as const,
};
const accountSid = `AC${"a".repeat(32)}`;
const authToken = "b".repeat(32);
const messageSid = `SM${"c".repeat(32)}`;

let receipts: AgentSmsReceiptStore;

beforeEach(() => {
  const reserved = new Set<string>();
  receipts = {
    reserve: vi.fn(async (id: string) => {
      if (reserved.has(id)) return false;
      reserved.add(id);
      return true;
    }),
    accept: vi.fn(async () => undefined),
    unconfirmed: vi.fn(async () => undefined),
  };
  vi.stubEnv("VOICE_SMS_ENABLED", "enabled");
  vi.stubEnv("TWILIO_ACCOUNT_SID", accountSid);
  vi.stubEnv("TWILIO_AUTH_TOKEN", authToken);
  vi.stubEnv("TWILIO_SMS_FROM", "+15557654321");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("agent-unavailable SMS sender", () => {
  it.each(["", "disabled"])("does not send when the gate is %j", async (gate) => {
    vi.stubEnv("VOICE_SMS_ENABLED", gate);
    const transport = vi.fn<typeof fetch>();

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).resolves.toEqual({ status: "disabled" });

    expect(transport).not.toHaveBeenCalled();
  });

  it.each(["forwarding", "connected", "unknown"] as const)(
    "does not send for outcome %s",
    async (outcome) => {
      const transport = vi.fn<typeof fetch>();

      await expect(
        sendAgentUnavailableSms({ ...input, outcome }, transport, receipts),
      ).resolves.toEqual({ status: "skipped" });

      expect(transport).not.toHaveBeenCalled();
    },
  );

  it.each(["busy", "no-answer", "voicemail"] as const)(
    "submits one message for explicit outcome %s",
    async (outcome) => {
      const transport = vi.fn<typeof fetch>().mockResolvedValue(
        Response.json({ sid: messageSid, status: "queued" }, { status: 201 }),
      );

      await expect(
        sendAgentUnavailableSms({ ...input, outcome }, transport, receipts),
      ).resolves.toEqual({
        status: "accepted",
        messageSid,
        providerStatus: "queued",
      });

      expect(transport).toHaveBeenCalledTimes(1);
    },
  );

  it("uses fixed message content and server-configured credentials", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ sid: messageSid, status: "queued" }, { status: 201 }),
    );

    await sendAgentUnavailableSms(input, transport, receipts);

    const [url, init] = transport.mock.calls[0];
    expect(url).toBe(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
    );
    expect(init?.redirect).toBe("error");
    expect(new Headers(init?.headers).get("authorization")).toBe(
      `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
    );

    const body = new URLSearchParams(String(init?.body));
    expect(body.get("To")).toBe(input.to);
    expect(body.get("From")).toBe("+15557654321");
    expect(body.get("Body")).toBe(AGENT_UNAVAILABLE_MESSAGE);
    expect(body.get("Body")).toContain("unavailable");
    expect(body.get("Body")).toContain("text us here");
    expect(body.has("callId")).toBe(false);
  });

  it("rejects an invalid recipient before contacting Twilio", async () => {
    const transport = vi.fn<typeof fetch>();

    await expect(
      sendAgentUnavailableSms({ ...input, to: "invalid" }, transport, receipts),
    ).rejects.toMatchObject({ code: "SMS_INVALID_INPUT" });

    expect(transport).not.toHaveBeenCalled();
  });

  it("fails closed when credentials are missing", async () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "");
    const transport = vi.fn<typeof fetch>();

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).rejects.toMatchObject({ code: "SMS_CONFIGURATION" });

    expect(transport).not.toHaveBeenCalled();
  });

  it.each([401, 500, 503])(
    "does not retry HTTP %s or expose its response body",
    async (status) => {
      const transport = vi.fn<typeof fetch>().mockResolvedValue(
        new Response("Private provider diagnostic.", { status }),
      );

      await expect(
        sendAgentUnavailableSms(input, transport, receipts),
      ).rejects.toMatchObject({
        code: "SMS_HTTP",
        status,
        message: "Agent follow-up message could not be submitted.",
      });

      expect(transport).toHaveBeenCalledTimes(1);
    },
  );

  it("rejects a malformed success response", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ status: "queued" }, { status: 201 }),
    );

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).rejects.toMatchObject({ code: "SMS_RESPONSE" });
  });

  it("bounds an unresponsive transport without retrying", async () => {
    vi.useFakeTimers();
    const transport = vi.fn<typeof fetch>().mockImplementation(
      () => new Promise<Response>(() => {}),
    );

    const pending = sendAgentUnavailableSms(input, transport, receipts);
    const rejection = expect(pending).rejects.toMatchObject({
      code: "SMS_TIMEOUT",
    });

    await vi.advanceTimersByTimeAsync(SMS_TIMEOUT_MS);
    await rejection;

    expect(transport.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("replaces transport diagnostics with a generic error", async () => {
    const transport = vi.fn<typeof fetch>().mockRejectedValue(
      new Error(`Private detail: ${authToken} ${input.to}`),
    );

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).rejects.toMatchObject({
      code: "SMS_UNAVAILABLE",
      message: "Agent follow-up message could not be submitted.",
    });
  });

  it("requires a receipt store before sending an eligible message", async () => {
    const transport = vi.fn<typeof fetch>();

    await expect(
      sendAgentUnavailableSms(input, transport),
    ).rejects.toMatchObject({ code: "SMS_RECEIPT_CONFIGURATION" });

    expect(transport).not.toHaveBeenCalled();
  });

  it("repeated invocations submit one message", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ sid: messageSid, status: "queued" }, { status: 201 }),
    );

    await sendAgentUnavailableSms(input, transport, receipts);

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).resolves.toEqual({ status: "duplicate" });

    expect(transport).toHaveBeenCalledTimes(1);
    expect(receipts.accept).toHaveBeenCalledWith(input.callId, messageSid);
  });

  it("overlapping invocations submit one message", async () => {
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    const transport = vi.fn<typeof fetch>().mockImplementation(() => pending);

    const first = sendAgentUnavailableSms(input, transport, receipts);
    const duplicate = await sendAgentUnavailableSms(input, transport, receipts);

    expect(duplicate).toEqual({ status: "duplicate" });
    expect(transport).toHaveBeenCalledTimes(1);

    finish(Response.json(
      { sid: messageSid, status: "queued" },
      { status: 201 },
    ));

    await expect(first).resolves.toMatchObject({
      status: "accepted",
      messageSid,
    });
  });

  it("does not send when reservation storage fails", async () => {
    vi.mocked(receipts.reserve).mockRejectedValue(
      new Error("Private database diagnostic."),
    );
    const transport = vi.fn<typeof fetch>();

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).rejects.toMatchObject({
      code: "SMS_RECEIPT",
      message: "Agent follow-up message could not be submitted.",
    });

    expect(transport).not.toHaveBeenCalled();
  });

  it("does not retry a previous failed submission", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("Unavailable", { status: 503 }),
    );

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).rejects.toMatchObject({ code: "SMS_HTTP", status: 503 });

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).resolves.toEqual({ status: "duplicate" });

    expect(transport).toHaveBeenCalledTimes(1);
    expect(receipts.unconfirmed).toHaveBeenCalledWith(input.callId);
  });

  it("does not resubmit when saving API acceptance fails", async () => {
    vi.mocked(receipts.accept).mockRejectedValue(
      new Error("Private database diagnostic."),
    );
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ sid: messageSid, status: "queued" }, { status: 201 }),
    );

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).rejects.toMatchObject({ code: "SMS_RECEIPT" });

    await expect(
      sendAgentUnavailableSms(input, transport, receipts),
    ).resolves.toEqual({ status: "duplicate" });

    expect(transport).toHaveBeenCalledTimes(1);
  });

});
