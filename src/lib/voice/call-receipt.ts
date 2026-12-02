import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export interface VoiceReceiptStore {
  reserve(callSid: string, fallback: string): Promise<boolean>;
  read(callSid: string): Promise<string>;
  complete(callSid: string, fallback: string, twiml: string): Promise<void>;
}

export function createVoiceReceiptStore(
  client: SupabaseClient,
  signal: AbortSignal,
): VoiceReceiptStore {
  return {
    async reserve(callSid, fallback) {
      const { error } = await client
        .from("voice_webhook_receipts")
        .insert({ call_sid: callSid, response_twiml: fallback })
        .abortSignal(signal);

      if (!error) return true;
      if (error.code === "23505") return false;
      throw new Error("Voice receipt reservation failed.");
    },

    async read(callSid) {
      const { data, error } = await client
        .from("voice_webhook_receipts")
        .select("response_twiml")
        .eq("call_sid", callSid)
        .abortSignal(signal)
        .single();

      if (
        error ||
        typeof data?.response_twiml !== "string" ||
        !data.response_twiml.trim()
      ) {
        throw new Error("Saved voice response is unavailable.");
      }
      return data.response_twiml;
    },

    async complete(callSid, fallback, twiml) {
      const { data, error } = await client
        .from("voice_webhook_receipts")
        .update({ response_twiml: twiml })
        .eq("call_sid", callSid)
        .eq("response_twiml", fallback)
        .select("response_twiml")
        .abortSignal(signal)
        .single();

      if (error || data?.response_twiml !== twiml) {
        throw new Error("Voice response could not be saved.");
      }
    },
  };
}

export async function withVoiceCallReceipt(
  store: VoiceReceiptStore,
  callSid: string,
  fallback: string,
  operation: () => Promise<string>,
) {
  if (!/^CA[0-9a-fA-F]{32}$/.test(callSid) || !fallback.trim()) {
    throw new Error("Invalid voice receipt input.");
  }

  const reserved = await store.reserve(callSid, fallback);

  if (!reserved) {
    return { twiml: await store.read(callSid), replayed: true };
  }

  // Only the successful reservation owner may contact the provider.
  // A failed or interrupted operation leaves the fallback persisted.
  const twiml = await operation();

  if (!twiml.trim()) {
    throw new Error("Voice provider returned an empty response.");
  }

  await store.complete(callSid, fallback, twiml);
  return { twiml, replayed: false };
}
