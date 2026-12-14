import { createHash } from "node:crypto";
import { isIP } from "node:net";
import IORedis from "ioredis";

const LIMIT = 100;
const WINDOW_MS = 15 * 60 * 1000;

export class MemoryCounter {
  private entries = new Map<string, { count: number; expires: number }>();

  consume(key: string, now = Date.now()) {
    let entry = this.entries.get(key);

    if (!entry || entry.expires <= now) {
      if (this.entries.size >= 10_000) {
        for (const [storedKey, value] of this.entries) {
          if (value.expires <= now) this.entries.delete(storedKey);
        }
        if (this.entries.size >= 10_000 && !this.entries.has(key)) {
          throw new Error("Rate counter capacity reached.");
        }
      }
      entry = { count: 0, expires: now + WINDOW_MS };
      this.entries.set(key, entry);
    }

    entry.count += 1;
    return {
      count: entry.count,
      remainingMs: Math.max(1, entry.expires - now),
    };
  }
}

export function clientIdentity(request: Request, trustProxy = false) {
  // Enable only behind a private proxy that replaces X-Real-IP.
  const address = trustProxy ? request.headers.get("x-real-ip") : null;
  return address && isIP(address) ? address : "untrusted-client";
}

const memory = new MemoryCounter();
let redis: IORedis | undefined;
let connecting: Promise<void> | undefined;

async function redisCounter(url: string, key: string) {
  if (!redis || redis.status === "end") {
    redis = new IORedis(url, {
      lazyConnect: true,
      enableOfflineQueue: false,
      connectTimeout: 1500,
      commandTimeout: 1500,
      maxRetriesPerRequest: 1,
      retryStrategy: (attempt) => attempt <= 3 ? 500 : null,
    });
    redis.on("error", () => {
      console.error("security.rate_limit.redis_unavailable");
    });
    connecting = redis.connect().finally(() => {
      connecting = undefined;
    });
  }

  if (connecting) await connecting;

  const result = await redis.eval(
    `local count = redis.call('INCR', KEYS[1])
     if count == 1 then
       redis.call('PEXPIRE', KEYS[1], ARGV[1])
     end
     return {count, redis.call('PTTL', KEYS[1])}`,
    1,
    key,
    WINDOW_MS,
  );

  if (
    !Array.isArray(result) || result.length !== 2
    || typeof result[0] !== "number" || typeof result[1] !== "number"
    || result[1] <= 0
  ) {
    throw new Error("Invalid rate counter response.");
  }

  return { count: result[0], remainingMs: result[1] };
}

export async function enforcePublicRateLimit(
  request: Request,
  headers: Headers,
): Promise<Response | null> {
  try {
    const identity = clientIdentity(
      request,
      process.env.TRUST_PROXY === "true",
    );
    const digest = createHash("sha256").update(identity).digest("hex");
    const key = "security:properties:" + digest;
    const redisUrl = process.env.SECURITY_REDIS_URL;

    if (!redisUrl && process.env.SECURITY_HARDENING_ENABLED === "true") {
      throw new Error("The hardened deployment requires Redis.");
    }

    const result = redisUrl
      ? await redisCounter(redisUrl, key)
      : memory.consume(key);

    headers.set("X-RateLimit-Limit", String(LIMIT));
    headers.set(
      "X-RateLimit-Remaining",
      String(Math.max(0, LIMIT - result.count)),
    );

    if (result.count > LIMIT) {
      headers.set(
        "Retry-After",
        String(Math.max(1, Math.ceil(result.remainingMs / 1000))),
      );
      return Response.json(
        { error: "Too many requests. Please retry later." },
        { status: 429, headers },
      );
    }

    return null;
  } catch {
    return Response.json(
      { error: "Request protection is temporarily unavailable." },
      { status: 503, headers },
    );
  }
}
