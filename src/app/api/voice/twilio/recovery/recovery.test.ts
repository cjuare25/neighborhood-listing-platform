import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { POST } from "./[step]/route";

const TOKEN = "unit-test-callback-token";
const ORIGIN = "https://voice.example.com";
const ROOT = "/api/voice/twilio/recovery";
const CALL_SID = `CA${"a".repeat(32)}`;

function request(
  step: string,
  fields: Record<string, string> = {},
) {
  const url = `${ORIGIN}${ROOT}/${step}`;
  const params = { CallSid: CALL_SID, ...fields };
  const signed = url + Object.keys(params).sort()
    .map((key) => `${key}${params[key as keyof typeof params]}`)
    .join("");
  const signature = createHmac("sha1", TOKEN)
    .update(signed).digest("base64");

  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": signature,
    },
    body: new URLSearchParams(params),
  });
}

function invoke(step: string, incoming = request(step)) {
  return POST(incoming, {
    params: Promise.resolve({ step }),
  });
}

beforeEach(() => {
  vi.stubEnv("TWILIO_AUTH_TOKEN", TOKEN);
  vi.stubEnv(
    "TWILIO_VOICE_WEBHOOK_URL",
    `${ORIGIN}/api/voice/twilio`,
  );
  vi.stubEnv("VOICE_VOICEMAIL_ENABLED", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("signed Twilio recovery callbacks", () => {
  it.each(["fallback", "consent", "complete"])(
    "rejects missing signatures on %s",
    async (step) => {
      const incoming = request(step);
      incoming.headers.delete("x-twilio-signature");
      expect((await invoke(step, incoming)).status).toBe(403);
    },
  );

  it("rejects an invalid signature", async () => {
    const incoming = request("fallback");
    incoming.headers.set("x-twilio-signature", "invalid");
    expect((await invoke("fallback", incoming)).status).toBe(403);
  });

  it("rejects a body modified after signing", async () => {
    const original = request("consent", { Digits: "0" });
    const incoming = new Request(original.url, {
      method: "POST",
      headers: original.headers,
      body: new URLSearchParams({ CallSid: CALL_SID, Digits: "1" }),
    });
    expect((await invoke("consent", incoming)).status).toBe(403);
  });

  it("fails closed without signing configuration", async () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "");
    expect((await invoke("fallback")).status).toBe(503);
  });

  it("rejects duplicate fields", async () => {
    const original = request("consent");
    const incoming = new Request(original.url, {
      method: "POST",
      headers: original.headers,
      body: `CallSid=${CALL_SID}&Digits=0&Digits=1`,
    });
    expect((await invoke("consent", incoming)).status).toBe(400);
  });

  it("rejects an invalid signed CallSid", async () => {
    const incoming = request("fallback", { CallSid: "invalid" });
    expect((await invoke("fallback", incoming)).status).toBe(400);
  });

  it("rejects a request signed for another callback path", async () => {
    expect((await invoke("consent", request("fallback"))).status).toBe(403);
  });

  it("plays offline audio without offering disabled voicemail", async () => {
    const response = await invoke("fallback");
    const body = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toContain("text/xml");
    expect(body).toContain(
      `<Play>${ORIGIN}/voice/provider-unavailable.wav</Play>`,
    );
    expect(body).toContain("Voicemail is not available.");
    expect(body).not.toContain("<Gather");
    expect(body).not.toContain("<Record");
  });

  it("offers consent when voicemail is explicitly enabled", async () => {
    vi.stubEnv("VOICE_VOICEMAIL_ENABLED", "enabled");
    const body = await (await invoke("fallback")).text();
    expect(body).toContain("<Gather");
    expect(body).toContain(`action="${ORIGIN}${ROOT}/consent"`);
    expect(body).not.toContain("<Record");
  });

  it("does not record when voicemail is disabled, even with digit 1", async () => {
    const body = await (
      await invoke("consent", request("consent", { Digits: "1" }))
    ).text();
    expect(body).not.toContain("<Record");
    expect(body).toContain("<Hangup/>");
  });

  it("records after consent only when enabled", async () => {
    vi.stubEnv("VOICE_VOICEMAIL_ENABLED", "enabled");
    const body = await (
      await invoke("consent", request("consent", { Digits: "1" }))
    ).text();
    expect(body).toContain("<Record");
    expect(body).toContain(`action="${ORIGIN}${ROOT}/complete"`);
    expect(body).toContain('maxLength="60"');
  });

  it("does not record after refusal", async () => {
    vi.stubEnv("VOICE_VOICEMAIL_ENABLED", "enabled");
    const body = await (
      await invoke("consent", request("consent", { Digits: "0" }))
    ).text();
    expect(body).not.toContain("<Record");
    expect(body).toContain("<Hangup/>");
  });

  it("acknowledges completion without claiming storage was verified", async () => {
    const body = await (await invoke("complete")).text();
    expect(body).toContain("Thank you. Goodbye.");
    expect(body).not.toContain("<Record");
  });

  it("rejects unknown recovery steps", async () => {
    expect((await invoke("unknown")).status).toBe(404);
  });
});
