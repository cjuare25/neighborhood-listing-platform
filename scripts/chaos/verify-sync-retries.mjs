import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import pg from "pg";

import { syncJobOptions } from "../../labs/chaos/sync-options.mjs";

assert.equal(
  process.env.CHAOS_DATABASE_ENABLED,
  "true",
  "Run with CHAOS_DATABASE_ENABLED=true to target the isolated lab.",
);

const connection = new IORedis({
  host: "127.0.0.1",
  port: 56379,
  maxRetriesPerRequest: null,
  lazyConnect: true,
  connectTimeout: 2000,
  retryStrategy: () => null,
});
const queueName = `chaos-mls-${randomUUID()}`;
const database = new pg.Pool({
  host: "127.0.0.1",
  port: 55432,
  user: "chaos",
  password: "local-chaos-only",
  database: "neighborhood_chaos",
  connectionTimeoutMillis: 2000,
  query_timeout: 2500,
});

const attempts = [];
const infrastructureErrors = [];
connection.on("error", (error) => {
  infrastructureErrors.push(error.message);
});
let queue;
let worker;

const server = createServer((_request, response) => {
  response.writeHead(500, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ error: "Deliberate upstream failure" }));
});

async function snapshot() {
  const result = await database.query(
    "SELECT * FROM properties ORDER BY id",
  );
  return {
    count: result.rows.length,
    sha256: createHash("sha256")
      .update(JSON.stringify(result.rows))
      .digest("hex"),
  };
}

try {
  await connection.connect();
  const before = await snapshot();
  assert.equal(before.count, 3, "Expected the three restored lab listings.");

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  assert(address && typeof address !== "string");
  const upstream = `http://127.0.0.1:${address.port}/reso/Property`;

  queue = new Queue(queueName, {
    connection,
    defaultJobOptions: syncJobOptions,
  });
  queue.on("error", (error) => {
    infrastructureErrors.push(error.message);
  });

  worker = new Worker(queueName, async () => {
    const attempt = {
      number: attempts.length + 1,
      started_at: new Date().toISOString(),
      started_ms: performance.now(),
    };
    attempts.push(attempt);

    try {
      const response = await fetch(upstream, {
        signal: AbortSignal.timeout(3000),
      });
      attempt.status = response.status;
      await response.text();

      if (!response.ok) {
        throw new Error(`Upstream HTTP ${response.status}`);
      }

      throw new Error("The failure fixture unexpectedly returned success.");
    } finally {
      attempt.finished_ms = performance.now();
      console.log(JSON.stringify({
        attempt: attempt.number,
        status: attempt.status,
        started_at: attempt.started_at,
      }));
    }
  }, { connection, concurrency: 1 });

  worker.on("error", (error) => {
    infrastructureErrors.push(error.message);
  });

  await worker.waitUntilReady();
  const job = await queue.add("sync-properties", { synthetic: true });

  const deadline = performance.now() + 30000;
  let state = await job.getState();

  while (state !== "failed" && performance.now() < deadline) {
    if (state === "completed") {
      throw new Error("Expected failure, but the job completed.");
    }
    await delay(200);
    state = await job.getState();
  }

  assert.equal(state, "failed", "Job did not reach failed state in 30 seconds.");

  const retained = await queue.getJob(job.id);
  assert(retained, "Failed job was not retained in Redis.");
  assert.equal(retained.attemptsMade, 3);
  assert.equal(retained.failedReason, "Upstream HTTP 500");
  assert.equal(attempts.length, 3);
  assert(attempts.every((attempt) => attempt.status === 500));

  const retryDelays = attempts.slice(1).map((attempt, index) =>
    Math.round(attempt.started_ms - attempts[index].finished_ms),
  );

  assert(retryDelays[0] >= 1900, "First retry happened too early.");
  assert(retryDelays[1] >= 3900, "Second retry happened too early.");

  const after = await snapshot();
  assert.deepEqual(after, before, "Existing listings changed.");
  assert.deepEqual(infrastructureErrors, []);

  const report = {
    passed: true,
    scope: "Controlled local HTTP 500 fixture; real BullMQ, Redis, and PostgreSQL.",
    live_mls_tested: false,
    queue: queueName,
    job_id: job.id,
    final_state: state,
    attempts_made: retained.attemptsMade,
    failed_reason: retained.failedReason,
    retry_delays_ms: retryDelays,
    failed_job_retained: true,
    listings_before: before,
    listings_after: after,
    attempts: attempts.map(({ number, started_at, status }) => ({
      number, started_at, status,
    })),
  };

  await mkdir("docs/evidence/chaos", { recursive: true });
  await writeFile(
    "docs/evidence/chaos/upstream-retries.json",
    JSON.stringify(report, null, 2) + "\n",
  );

  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error("Chaos retry experiment failed:", error.message);
  process.exitCode = 1;
} finally {
  const cleanup = await Promise.allSettled([
    worker ? worker.close() : Promise.resolve(),
    queue ? queue.close() : Promise.resolve(),
  ]);
  connection.disconnect();

  for (const result of cleanup) {
    if (result.status === "rejected") {
      console.error("Queue cleanup failed:", result.reason?.message);
      process.exitCode = 1;
    }
  }
  if (server.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
  await database.end();
}
