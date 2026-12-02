import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  requestVapiCallTwiml,
  VAPI_CALL_TIMEOUT_MS,
} from "./vapi-call";

const input = {
  customerNumber: "+15551234567",
  propertyId: "a6100000-0000-4000-8000-000000000001",
};

const config = {
  privateKey: "unit-test-private-key",
  phoneNumberId: "11111111-1111-4111-8111-111111111111",
  assistantId: "22222222-2222-4222-8222-222222222222",
};

const callId = "33333333-3333-4333-8333-333333333333";
const twiml = "<Response><Connect><Stream url=\"wss://example.com/audio\"/></Connect></Response>";

afterEach(() => {
  vi.useRealTimers();
});

describe("Vapi call connection adapter", () => {
  it("requests TwiML with the confirmed property and provider bypass", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        id: callId,
        phoneCallProviderDetails: { twiml },
      }, { status: 201 }),
    );

    const result = await requestVapiCallTwiml(input, config, transport);

    expect(result).toEqual({ callId, twiml });
    expect(transport).toHaveBeenCalledTimes(1);

    const [url, init] = transport.mock.calls[0];
    expect(url).toBe("https://api.vapi.ai/call");
    expect(init?.redirect).toBe("error");
    expect(init?.headers).toEqual({
      authorization: `Bearer ${config.privateKey}`,
      "content-type": "application/json",
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      phoneNumberId: config.phoneNumberId,
      assistantId: config.assistantId,
      phoneCallProviderBypassEnabled: true,
      customer: { number: input.customerNumber },
      assistantOverrides: {
        variableValues: { propertyId: input.propertyId },
      },
    });
  });

  it.each([500, 503])(
    "classifies HTTP %s without retrying or exposing the response body",
    async (status) => {
      const transport = vi.fn<typeof fetch>().mockResolvedValue(
        new Response("Sensitive upstream diagnostic", { status }),
      );

      await expect(
        requestVapiCallTwiml(input, config, transport),
      ).rejects.toMatchObject({
        code: "VAPI_HTTP",
        status,
        message: "Voice provider connection could not be prepared.",
      });

      expect(transport).toHaveBeenCalledTimes(1);
    },
  );

  it("rejects an invalid property before contacting Vapi", async () => {
    const transport = vi.fn<typeof fetch>();

    await expect(requestVapiCallTwiml(
      { ...input, propertyId: "invalid" },
      config,
      transport,
    )).rejects.toMatchObject({ code: "VAPI_INVALID_INPUT" });

    expect(transport).not.toHaveBeenCalled();
  });

  it("rejects missing credentials before contacting Vapi", async () => {
    const transport = vi.fn<typeof fetch>();

    await expect(requestVapiCallTwiml(
      input,
      { ...config, privateKey: "" },
      transport,
    )).rejects.toMatchObject({ code: "VAPI_CONFIGURATION" });

    expect(transport).not.toHaveBeenCalled();
  });

  it("rejects a success response without call connection fields", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ id: callId }),
    );

    await expect(
      requestVapiCallTwiml(input, config, transport),
    ).rejects.toMatchObject({ code: "VAPI_RESPONSE" });
  });

  it("rejects malformed JSON", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("not JSON", { status: 200 }),
    );

    await expect(
      requestVapiCallTwiml(input, config, transport),
    ).rejects.toMatchObject({ code: "VAPI_RESPONSE" });
  });

  it("replaces transport error details with a generic error", async () => {
    const transport = vi.fn<typeof fetch>().mockRejectedValue(
      new Error(`Sensitive detail: ${config.privateKey}`),
    );

    await expect(
      requestVapiCallTwiml(input, config, transport),
    ).rejects.toMatchObject({
      code: "VAPI_UNAVAILABLE",
      message: "Voice provider connection could not be prepared.",
    });
  });

  it("enforces the deadline even if the transport ignores abort", async () => {
    vi.useFakeTimers();
    const transport = vi.fn<typeof fetch>().mockImplementation(
      () => new Promise<Response>(() => {}),
    );

    const pending = requestVapiCallTwiml(input, config, transport);
    const rejection = expect(pending).rejects.toMatchObject({
      code: "VAPI_TIMEOUT",
    });

    await vi.advanceTimersByTimeAsync(VAPI_CALL_TIMEOUT_MS);
    await rejection;

    const signal = transport.mock.calls[0][1]?.signal;
    expect(signal?.aborted).toBe(true);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("includes response-body reading within the deadline", async () => {
    vi.useFakeTimers();

    let finishBody!: () => void;
    const response = new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          finishBody = () => controller.close();
        },
      }),
      { status: 200 },
    );
    const transport = vi.fn<typeof fetch>().mockResolvedValue(response);

    const pending = requestVapiCallTwiml(input, config, transport);
    const rejection = expect(pending).rejects.toMatchObject({
      code: "VAPI_TIMEOUT",
    });

    await vi.advanceTimersByTimeAsync(VAPI_CALL_TIMEOUT_MS);
    await rejection;

    expect(transport.mock.calls[0][1]?.signal?.aborted).toBe(true);
    finishBody();
  });
});
