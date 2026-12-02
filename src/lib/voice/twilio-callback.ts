import "server-only";

import twilio from "twilio";

type Verification =
  | { ok: true; params: Record<string, string>; origin: string }
  | { ok: false; response: Response };

function reject(message: string, status: number): Verification {
  return {
    ok: false,
    response: new Response(message, {
      status,
      headers: { "Cache-Control": "no-store" },
    }),
  };
}

export async function verifyTwilioCallback(
  request: Request,
  expectedPath: string,
): Promise<Verification> {
  const signature = request.headers.get("x-twilio-signature");
  if (!signature) return reject("Forbidden", 403);

  const token = process.env.TWILIO_AUTH_TOKEN;
  const configured = process.env.TWILIO_VOICE_WEBHOOK_URL;
  if (!token || !configured) return reject("Service unavailable", 503);

  let canonical: URL;
  try {
    const base = new URL(configured);
    if (
      base.protocol !== "https:" ||
      base.username || base.password || base.hash
    ) {
      return reject("Service unavailable", 503);
    }
    canonical = new URL(expectedPath, base.origin);
    const incoming = new URL(request.url);
    if (incoming.pathname !== expectedPath || incoming.search) {
      return reject("Forbidden", 403);
    }
  } catch {
    return reject("Service unavailable", 503);
  }

  const contentType = request.headers.get("content-type")
    ?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/x-www-form-urlencoded") {
    return reject("Unsupported media type", 415);
  }

  let params: Record<string, string>;
  try {
    const body = await request.text();
    if (body.length > 32768) return reject("Request too large", 413);

    const entries = [...new URLSearchParams(body).entries()];
    if (new Set(entries.map(([key]) => key)).size !== entries.length) {
      return reject("Duplicate form fields", 400);
    }
    params = Object.fromEntries(entries);
  } catch {
    return reject("Invalid form body", 400);
  }

  if (!twilio.validateRequest(token, signature, canonical.href, params)) {
    return reject("Forbidden", 403);
  }

  if (!/^CA[0-9a-fA-F]{32}$/.test(params.CallSid ?? "")) {
    return reject("Invalid CallSid", 400);
  }

  return { ok: true, params, origin: canonical.origin };
}
