import "server-only";

import { z } from "zod";

export const VAPI_CALL_TIMEOUT_MS = 2500;

const inputSchema = z.object({
  customerNumber: z.string().regex(/^\+[1-9]\d{7,14}$/),
  propertyId: z.string().uuid(),
});

const configSchema = z.object({
  privateKey: z.string().min(1).regex(/^\S+$/),
  phoneNumberId: z.string().uuid(),
  assistantId: z.string().uuid(),
});

const responseSchema = z.object({
  id: z.string().uuid(),
  phoneCallProviderDetails: z.object({
    twiml: z.string().trim().min(1).max(32768),
  }),
});

type FailureCode =
  | "VAPI_CONFIGURATION"
  | "VAPI_INVALID_INPUT"
  | "VAPI_HTTP"
  | "VAPI_RESPONSE"
  | "VAPI_TIMEOUT"
  | "VAPI_UNAVAILABLE";

export class VapiCallError extends Error {
  constructor(
    public readonly code: FailureCode,
    public readonly status?: number,
  ) {
    super("Voice provider connection could not be prepared.");
    this.name = "VapiCallError";
  }
}

export async function requestVapiCallTwiml(
  input: z.infer<typeof inputSchema>,
  config: z.infer<typeof configSchema>,
  transport: typeof fetch = fetch,
  timeoutMs = VAPI_CALL_TIMEOUT_MS,
) {
  const parsedInput = inputSchema.safeParse(input);
  const parsedConfig = configSchema.safeParse(config);

  if (!parsedInput.success) {
    throw new VapiCallError("VAPI_INVALID_INPUT");
  }
  if (!parsedConfig.success) {
    throw new VapiCallError("VAPI_CONFIGURATION");
  }

  if (
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > VAPI_CALL_TIMEOUT_MS
  ) {
    throw new VapiCallError("VAPI_CONFIGURATION");
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new VapiCallError("VAPI_TIMEOUT");
      reject(error);
      controller.abort(error);
    }, timeoutMs);
  });

  const operation = async () => {
    const response = await transport("https://api.vapi.ai/call", {
      method: "POST",
      headers: {
        authorization: `Bearer ${parsedConfig.data.privateKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        phoneNumberId: parsedConfig.data.phoneNumberId,
        assistantId: parsedConfig.data.assistantId,
        phoneCallProviderBypassEnabled: true,
        customer: { number: parsedInput.data.customerNumber },
        assistantOverrides: {
          variableValues: {
            propertyId: parsedInput.data.propertyId,
          },
        },
      }),
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new VapiCallError("VAPI_HTTP", response.status);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new VapiCallError("VAPI_RESPONSE");
    }

    const parsed = responseSchema.safeParse(body);
    if (!parsed.success) {
      throw new VapiCallError("VAPI_RESPONSE");
    }

    return {
      callId: parsed.data.id,
      twiml: parsed.data.phoneCallProviderDetails.twiml,
    };
  };

  try {
    return await Promise.race([
      Promise.resolve().then(operation),
      timeout,
    ]);
  } catch (error) {
    if (error instanceof VapiCallError) throw error;
    throw new VapiCallError("VAPI_UNAVAILABLE");
  } finally {
    clearTimeout(timer);
  }
}
