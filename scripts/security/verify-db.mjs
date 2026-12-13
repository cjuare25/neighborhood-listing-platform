import assert from "node:assert/strict";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 2000,
});
let client;

try {
  client = await pool.connect();

  const { rows: [permissions] } = await client.query(`
    SELECT current_user AS account,
      has_table_privilege(current_user, 'public.properties', 'SELECT') AS can_select,
      has_table_privilege(current_user, 'public.properties', 'INSERT') AS can_insert,
      has_table_privilege(current_user, 'public.properties', 'UPDATE') AS can_update,
      has_table_privilege(current_user, 'public.properties', 'DELETE') AS can_delete
  `);

  assert.equal(permissions.account, "security_reader");
  assert.equal(permissions.can_select, true);
  assert.equal(permissions.can_insert, false);
  assert.equal(permissions.can_update, false);
  assert.equal(permissions.can_delete, false);

  const before = await client.query("SELECT COUNT(*)::int AS count FROM properties");

  await client.query("BEGIN");
  await client.query("SET LOCAL transaction_read_only = off");

  let denied = false;
  try {
    // WHERE false ensures no rows change even if permissions are wrong.
    await client.query("DELETE FROM properties WHERE false");
  } catch (error) {
    assert.equal(error.code, "42501");
    denied = true;
  }
  await client.query("ROLLBACK");
  assert.equal(denied, true);

  const after = await client.query("SELECT COUNT(*)::int AS count FROM properties");
  assert.equal(before.rows[0].count, 3);
  assert.equal(after.rows[0].count, 3);

  console.log(JSON.stringify({
    passed: true,
    scope: "Isolated hardened Docker database",
    ...permissions,
    attempted_write_denied: denied,
    rows_before: before.rows[0].count,
    rows_after: after.rows[0].count,
  }, null, 2));
} catch {
  console.error("Database permission verification failed.");
  process.exitCode = 1;
} finally {
  if (client) {
    await client.query("ROLLBACK").catch(() => {});
    client.release();
  }
  await pool.end();
}
