import "server-only";

import { setTimeout as delay } from "node:timers/promises";

// Preview lab transport: the existing deadline aborts this delay
// before a request is sent to Supabase.
export const delayedSponsorFetch: typeof fetch = async (input, init) => {
  const signal =
    init?.signal ??
    (input instanceof Request ? input.signal : undefined);

  await delay(3000, undefined, { signal: signal ?? undefined });
  return fetch(input, init);
};
