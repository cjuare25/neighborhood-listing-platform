import "server-only";

import { z } from "zod";
import {
  withAgentSmsReceipt,
  type AgentSmsReceiptStore,
} from "./agent-sms-receipt";

export const SMS_TIMEOUT_MS = 2500;
export const AGENT_UNAVAILABLE_MESSAGE =
  "Neighborhood Listing Platform: Our leasing agent is unavailable. " +
  "Please text us here for assistance.";

const inputSchema = z.object({
  callId: z.string().uuid(),
  to: z.string().regex(/^\+[1-9]\d{7,14}$/),
  outcome: z.enum([
    "busy", "no-answer", "voicemail",
    "forwarding", "connected", "unknown",
  ]),
}).strict();

const configSchema = z.object({
  accountSid: z.string().regex(/^AC[0-9a-fA-F]{32}$/),
  authToken: z.string().regex(/^[0-9a-fA-F]{32}$/),
  from: z.string().regex(/^\+[1-9]\d{7,14}$/),
});

const responseSchema = z.object({
  sid: z.string().regex(/^SM[0-9a-fA-F]{32}$/),
  status: z.enum(["accepted", "queued", "sending", "sent", "delivered"]),
});

export class AgentSmsError extends Error {
  constructor(
    public readonly code: string,
    public readonly status?: number,
  ) {
    super("Agent follow-up message could not be submitted.");
    this.name = "AgentSmsError";
  }
}

export async function sendAgentUnavailableSms(
  input: z.infer<typeof inputSchema>,
  transport: typeof fetch = fetch,
  receipts?: AgentSmsReceiptStore,
) {
  if (process.env.VOICE_SMS_ENABLED !== "enabled") {
    return { status: "disabled" as const };
  }

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    throw new AgentSmsError("SMS_INVALID_INPUT");
  }

  if (!["busy", "no-answer", "voicemail"].includes(parsed.data.outcome)) {
    return { status: "skipped" as const };
  }

  const config = configSchema.safeParse({
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    from: process.env.TWILIO_SMS_FROM,
  });
  if (!config.success) {
    throw new AgentSmsError("SMS_CONFIGURATION");
  }

  if (!receipts) {
    throw new AgentSmsError("SMS_RECEIPT_CONFIGURATION");
  }

  try {
    return await withAgentSmsReceipt(
      receipts,
      parsed.data.callId,
      async () => {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const error = new AgentSmsError("SMS_TIMEOUT");
          reject(error);
          controller.abort(error);
        }, SMS_TIMEOUT_MS);
      });

      const operation = async () => {
        const credentials = Buffer.from(
          `${config.data.accountSid}:${config.data.authToken}`,
        ).toString("base64");

        const response = await transport(
          `https://api.twilio.com/2010-04-01/Accounts/${config.data.accountSid}/Messages.json`,
          {
            method: "POST",
            headers: {
              authorization: `Basic ${credentials}`,
              "content-type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              To: parsed.data.to,
              From: config.data.from,
              Body: AGENT_UNAVAILABLE_MESSAGE,
            }),
            cache: "no-store",
            redirect: "error",
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          throw new AgentSmsError("SMS_HTTP", response.status);
        }

        let body: unknown;
        try {
          body = await response.json();
        } catch {
          throw new AgentSmsError("SMS_RESPONSE");
        }

        const result = responseSchema.safeParse(body);
        if (!result.success) {
          throw new AgentSmsError("SMS_RESPONSE");
        }

        return {
          status: "accepted" as const,
          messageSid: result.data.sid,
          providerStatus: result.data.status,
        };
      };

      try {
        return await Promise.race([
          Promise.resolve().then(operation),
          timeout,
        ]);
      } catch (error) {
        if (error instanceof AgentSmsError) throw error;
        throw new AgentSmsError("SMS_UNAVAILABLE");
      } finally {
        clearTimeout(timer);
      }
      },
    );
  } catch (error) {
    if (error instanceof AgentSmsError) throw error;
    throw new AgentSmsError("SMS_RECEIPT");
  }
}
