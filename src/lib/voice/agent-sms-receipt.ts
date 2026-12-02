import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export interface AgentSmsReceiptStore {
  reserve(callId: string): Promise<boolean>;
  accept(callId: string, messageSid: string): Promise<void>;
  unconfirmed(callId: string): Promise<void>;
}

const acceptedSchema = z.object({
  status: z.literal("accepted"),
  messageSid: z.string().regex(/^SM[0-9a-fA-F]{32}$/),
  providerStatus: z.string().optional(),
});

export function createAgentSmsReceiptStore(
  client: SupabaseClient,
  signal: AbortSignal,
): AgentSmsReceiptStore {
  return {
    async reserve(callId) {
      const { error } = await client
        .from("voice_sms_receipts")
        .insert({ call_id: callId })
        .abortSignal(signal);

      if (!error) return true;
      if (error.code === "23505") return false;
      throw new Error("SMS reservation failed.");
    },

    async accept(callId, messageSid) {
      const { data, error } = await client
        .from("voice_sms_receipts")
        .update({
          submission_status: "accepted",
          message_sid: messageSid,
        })
        .eq("call_id", callId)
        .eq("submission_status", "reserved")
        .select("message_sid")
        .abortSignal(signal)
        .single();

      if (error || data?.message_sid !== messageSid) {
        throw new Error("SMS acceptance could not be saved.");
      }
    },

    async unconfirmed(callId) {
      const { error } = await client
        .from("voice_sms_receipts")
        .update({ submission_status: "unconfirmed" })
        .eq("call_id", callId)
        .eq("submission_status", "reserved")
        .abortSignal(signal);

      if (error) {
        throw new Error("SMS outcome could not be saved.");
      }
    },
  };
}

export async function withAgentSmsReceipt(
  store: AgentSmsReceiptStore,
  callId: string,
  operation: () => Promise<unknown>,
) {
  if (!z.string().uuid().safeParse(callId).success) {
    throw new Error("Invalid SMS receipt input.");
  }

  if (!await store.reserve(callId)) {
    return { status: "duplicate" as const };
  }

  try {
    const result = acceptedSchema.safeParse(await operation());
    if (!result.success) {
      throw new Error("SMS submission was not confirmed.");
    }

    await store.accept(callId, result.data.messageSid);
    return result.data;
  } catch (error) {
    try {
      await store.unconfirmed(callId);
    } catch {
      // The existing reservation still prevents another submission attempt.
    }
    throw error;
  }
}
