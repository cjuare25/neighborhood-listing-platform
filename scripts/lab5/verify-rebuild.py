import json
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path

project = "neighborhood-listing-platform-lab5"
config = Path("supabase/config.toml").read_text()
assert 'project_id = "' + project + '"' in config

container = "supabase_db_" + project
names = subprocess.check_output(
    ["docker", "ps", "--format", "{{.Names}}"], text=True
).splitlines()
assert container in names, "Expected isolated Lab 5 database is not running."

private = Path(".lab5-private")
assert subprocess.run(
    ["git", "check-ignore", "-q", str(private / "probe")]
).returncode == 0

log_path = private / "database-rebuild.log"
descriptor = os.open(
    log_path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600
)
os.chmod(log_path, 0o600)

print("Rebuilding only the local Lab 5 development database.", flush=True)
with os.fdopen(descriptor, "w") as log:
    result = subprocess.run(
        [
            "npx", "--no-install", "supabase",
            "db", "reset", "--local", "--yes",
        ],
        stdout=log, stderr=subprocess.STDOUT,
    )

assert result.returncode == 0, (
    "Local rebuild failed. Private output was not printed."
)

query = """
SELECT jsonb_build_object(
  'migration_applied', EXISTS (
    SELECT 1 FROM supabase_migrations.schema_migrations
    WHERE version = '20261214010000'
  ),
  'rls_tables', (
    SELECT jsonb_object_agg(c.relname, c.relrowsecurity)
    FROM pg_class AS c
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN (
        'profiles', 'properties', 'sponsors',
        'property_sponsors', 'inquiries'
      )
  ),
  'service_role_bypasses_rls', (
    SELECT rolbypassrls FROM pg_roles WHERE rolname = 'service_role'
  ),
  'client_can_update_status',
    has_column_privilege(
      'authenticated', 'public.properties', 'status', 'UPDATE'
    ),
  'client_can_transfer_ownership',
    has_column_privilege(
      'authenticated', 'public.properties', 'owner_id', 'UPDATE'
    ),
  'client_can_assign_profile_role',
    has_column_privilege(
      'authenticated', 'public.profiles', 'role', 'UPDATE'
    )
);
"""

result = subprocess.run(
    [
        "docker", "exec", "-i", container,
        "psql", "-X", "-q", "-A", "-t",
        "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres",
    ],
    input=query, capture_output=True, text=True,
)
assert result.returncode == 0, "Schema verification query failed."
checks = json.loads(result.stdout)

assert checks["migration_applied"] is True
assert len(checks["rls_tables"]) == 5
assert all(checks["rls_tables"].values())
assert checks["service_role_bypasses_rls"] is True
assert checks["client_can_update_status"] is False
assert checks["client_can_transfer_ownership"] is False
assert checks["client_can_assign_profile_role"] is False

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "scope": "Clean rebuild of the isolated local Supabase Lab 5 project",
    "passed": True,
    **checks,
}
destination = Path("docs/evidence/lab5/schema-rebuild.json")
destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_text(json.dumps(report, indent=2) + "\n")

print(json.dumps(report, indent=2))
print("Saved:", destination)
print("No hosted database was targeted; no credentials were printed.")
