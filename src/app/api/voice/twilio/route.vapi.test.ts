import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  lookup: vi.fn(),
  transport: vi.fn(),
  reserveFails: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: mocks.createClient,
}));
vi.mock("../../../../lib/voice/supabase-routing", () => ({
  createSupabaseListingLookup: () => mocks.lookup,
}));

import { POST } from "./route";
import { POST as recoveryPOST } from "./recovery/[step]/route";

const origin = "https://voice.example.com";
const token = "unit-test-signing-token";
const callSid = `CA${"b".repeat(32)}`;
const callId = "33333333-3333-4333-8333-333333333333";
const connected = "<Response><Connect><Stream url=\"wss://example.com/audio\"/></Connect></Response>";
const rows = new Map<string, string>();

function signedRequest(path = "/api/voice/twilio") {
  const url = new URL(path, origin).href;
  const fields: Record<string, string> = {
    CallSid: callSid,
    From: "+15551234567",
    To: "+15555550100",
  };
  const signature = createHmac("sha1", token)
    .update(url + Object.keys(fields).sort()
      .map((key) => key + fields[key]).join(""))
    .digest("base64");

  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": signature,
    },
    body: new URLSearchParams(fields),
  });
}

function receiptTable() {
  return {
    insert(row: { call_sid: string; response_twiml: string }) {
      return {
        async abortSignal() {
          if (mocks.reserveFails) {
            return { error: { code: "08006" } };
          }
          if (rows.has(row.call_sid)) {
            return { error: { code: "23505" } };
          }
          rows.set(row.call_sid, row.response_twiml);
          return { error: null };
        },
      };
    },
    select() {
      let id = "";
      const query = {
        eq(column: string, value: string) {
          expect(column).toBe("call_sid");
          id = value;
          return query;
        },
        abortSignal() { return query; },
        async single() {
          return {
            data: { response_twiml: rows.get(id) },
            error: null,
          };
        },
      };
      return query;
    },
    update(row: { response_twiml: string }) {
      let id = "";
      let expected = "";
      const query = {
        eq(column: string, value: string) {
          if (column === "call_sid") id = value;
          else if (column === "response_twiml") expected = value;
          else throw new Error("Unexpected filter.");
          return query;
        },
        select() { return query; },
        abortSignal() { return query; },
        async single() {
          if (!rows.has(id) || rows.get(id) !== expected) {
            return { data: null, error: { code: "PGRST116" } };
          }
          rows.set(id, row.response_twiml);
          return { data: { response_twiml: row.response_twiml }, error: null };
        },
      };
      return query;
    },
  };
}

beforeEach(() => {
  rows.clear();
  vi.clearAllMocks();
  mocks.transport.mockReset();
  mocks.reserveFails = false;
  mocks.lookup.mockResolvedValue({
    id: "a6100000-0000-4000-8000-000000000001",
    address: "125 Maple Street",
    status: "approved",
  });
  mocks.createClient.mockReturnValue({
    from(table: string) {
      expect(table).toBe("voice_webhook_receipts");
      return receiptTable();
    },
  });

  vi.stubEnv("TWILIO_AUTH_TOKEN", token);
  vi.stubEnv("TWILIO_VOICE_WEBHOOK_URL", origin + "/api/voice/twilio");
  vi.stubEnv("SUPABASE_URL", "https://storage.example.com");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "unit-test-service-key");
  vi.stubEnv("VOICE_VAPI_ENABLED", "enabled");
  vi.stubEnv("VOICE_VOICEMAIL_ENABLED", "");
  vi.stubEnv("VAPI_PRIVATE_KEY", "unit-test-private-key");
  vi.stubEnv("VAPI_PHONE_NUMBER_ID", "11111111-1111-4111-8111-111111111111");
  vi.stubEnv("VAPI_ASSISTANT_ID", "22222222-2222-4222-8222-222222222222");
  vi.stubGlobal("fetch", mocks.transport);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("gated Twilio to Vapi integration", () => {
  it("keeps the existing greeting when the gate is disabled", async () => {
    vi.stubEnv("VOICE_VAPI_ENABLED", "");
    const response = await POST(signedRequest());

    expect(await response.text()).toContain("125 Maple Street");
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it("does not contact Vapi for an unmapped number", async () => {
    mocks.lookup.mockResolvedValue(null);
    const response = await POST(signedRequest());

    expect(await response.text()).toContain("could not find an active property");
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it.each([500, 503])(
    "routes provider HTTP %s to signed offline recovery without retrying",
    async (status) => {
      mocks.transport.mockResolvedValue(
        new Response("private-provider-detail", { status }),
      );

      const response = await POST(signedRequest());
      const xml = await response.text();

      expect(response.status).toBe(200);
      expect(xml).toContain("<Redirect method=\"POST\">");
      expect(xml).toContain(origin + "/api/voice/twilio/recovery/fallback");

      const recovery = await recoveryPOST(
        signedRequest("/api/voice/twilio/recovery/fallback"),
        { params: Promise.resolve({ step: "fallback" }) },
      );
      const recoveryXml = await recovery.text();

      expect(recovery.status).toBe(200);
      expect(recoveryXml).toContain("<Play>");
      expect(recoveryXml).toContain("/voice/provider-unavailable.wav");
      expect(recoveryXml).not.toContain("<Record");
      expect(recoveryXml).not.toContain("<Stream");

      const retry = await POST(signedRequest());
      expect(await retry.text()).toBe(xml);
      expect(mocks.transport).toHaveBeenCalledTimes(1);
      expect(rows.size).toBe(1);

      const logs = JSON.stringify(vi.mocked(console.info).mock.calls);
      expect(logs).toContain("twilio.voice.provider_failed");
      expect(logs).not.toContain("private-provider-detail");
      expect(logs).not.toContain("unit-test-private-key");
    },
  );

  it("reserves before provider creation and replays the saved connection", async () => {
    mocks.transport.mockImplementation(async () => {
      expect(rows.get(callSid)).toContain("<Redirect");
      return Response.json({
        id: callId,
        phoneCallProviderDetails: { twiml: connected },
      }, { status: 201 });
    });

    const first = await POST(signedRequest());
    expect(await first.text()).toBe(connected);

    const retry = await POST(signedRequest());
    expect(await retry.text()).toBe(connected);
    expect(mocks.transport).toHaveBeenCalledTimes(1);
    expect(rows.size).toBe(1);
  });

  it("does not create a second session for overlapping callbacks", async () => {
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => { finish = resolve; });
    mocks.transport.mockImplementation(() => pending);

    const first = POST(signedRequest());
    await vi.waitFor(() => expect(mocks.transport).toHaveBeenCalledTimes(1));

    const duplicate = await POST(signedRequest());
    expect(await duplicate.text()).toContain("<Redirect");
    expect(mocks.transport).toHaveBeenCalledTimes(1);

    finish(Response.json({
      id: callId,
      phoneCallProviderDetails: { twiml: connected },
    }, { status: 201 }));

    const completed = await first;
    expect(await completed.text()).toBe(connected);
    expect(rows.size).toBe(1);
  });

  it("does not contact Vapi if reservation storage fails", async () => {
    mocks.reserveFails = true;
    const response = await POST(signedRequest());

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("temporarily unavailable");
    expect(mocks.transport).not.toHaveBeenCalled();
  });

  it("rejects unsigned requests before storage or provider access", async () => {
    const request = signedRequest();
    request.headers.delete("x-twilio-signature");
    const response = await POST(request);

    expect(response.status).toBe(403);
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.transport).not.toHaveBeenCalled();
  });
});
