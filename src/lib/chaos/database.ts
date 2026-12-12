import { Pool } from "pg";

let pool: Pool | undefined;

export function getChaosDatabase(): Pool {
  if (process.env.CHAOS_DATABASE_ENABLED !== "true") {
    throw new Error("The isolated database is not enabled.");
  }

  if (!pool) {
    pool = new Pool({
      host: "127.0.0.1",
      port: 55432,
      user: "chaos",
      password: "local-chaos-only",
      database: "neighborhood_chaos",
      max: 2,
      connectionTimeoutMillis: 2000,
      query_timeout: 2500,
      statement_timeout: 2000,
      idleTimeoutMillis: 5000,
    });

    // A stopped database can also interrupt an idle pooled connection.
    pool.on("error", () => {
      console.error("chaos.database.idle_connection_error");
    });
  }

  return pool;
}
