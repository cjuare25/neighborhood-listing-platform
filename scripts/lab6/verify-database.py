import json
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path

project = "neighborhood-listing-platform-lab5"
assert f'project_id = "{project}"' in Path("supabase/config.toml").read_text()
container = "supabase_db_" + project

def sql(statement):
    result = subprocess.run([
        "docker", "exec", "-i", container,
        "psql", "-U", "postgres", "-d", "postgres",
        "-X", "-qAt", "-v", "ON_ERROR_STOP=1",
    ], input=statement, capture_output=True, text=True)
    assert result.returncode == 0, "Local database verification failed."
    return result.stdout.strip()

tables = [
    "contextual_property_areas",
    "contextual_sponsor_campaigns",
    "contextual_campaign_zip_scopes",
    "contextual_sponsor_events",
]
checks = []
for table in tables:
    result = json.loads(sql(f"""
      SELECT jsonb_build_object(
        'rls', c.relrowsecurity,
        'anonymous_access', has_table_privilege(
          'anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE'
        ),
        'authenticated_access', has_table_privilege(
          'authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE'
        )
      )
      FROM pg_catalog.pg_class AS c
      JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = '{table}';
    """))
    assert result["rls"] is True
    assert result["anonymous_access"] is False
    assert result["authenticated_access"] is False
    checks.append({"table": table, **result})
    print("PASS: RLS and client privilege restrictions:", table)

functions = [
    "public.lab6_sponsor_context(uuid,text,timestamptz)",
    "public.lab6_record_sponsor_event(uuid,text,uuid,uuid,text,text,text,text,text)",
]
for function in functions:
    for role in ["anon", "authenticated"]:
        permitted = sql(
            f"SELECT has_function_privilege('{role}', '{function}', 'EXECUTE');"
        )
        assert permitted == "f"
    print("PASS: database function is not executable by client roles:",
          function.split("(")[0])

sql("""
  ANALYZE public.properties;
  ANALYZE public.sponsors;
  ANALYZE public.contextual_property_areas;
  ANALYZE public.contextual_sponsor_campaigns;
  ANALYZE public.contextual_campaign_zip_scopes;
""")

migration = Path(
    "supabase/migrations/20261217020000_contextual_sponsor_query.sql"
).read_text()
query = migration.split("AS $function$", 1)[1].split("$function$;", 1)[0].strip()
fixtures = json.loads(Path("docs/evidence/lab6/fixtures.json").read_text())
root = Path("docs/evidence/lab6")
plans = []

for label in ["exact", "nearby", "house"]:
    statement = query
    replacements = {
        "p_property_id": "'" + fixtures[label]["property_id"] + "'::uuid",
        "p_placement": "'property_detail'::text",
        "p_at": "'2026-12-17T12:00:00.000Z'::timestamptz",
    }
    for name, value in replacements.items():
        statement = re.sub(r"\b" + name + r"\b", lambda _: value, statement)

    plan = json.loads(sql(
        "SET ROLE service_role;\n"
        "EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)\n" + statement
    ))
    (root / f"explain-{label}.json").write_text(
        json.dumps(plan, indent=2) + "\n"
    )
    measured = {
        "example": label,
        "planning_ms": plan[0]["Planning Time"],
        "execution_ms": plan[0]["Execution Time"],
    }
    plans.append(measured)
    print("EXPLAIN:", json.dumps(measured))

(root / "database-verification.json").write_text(json.dumps({
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "passed": True,
    "scope": "Isolated local Supabase, fictional fixtures",
    "tables": checks,
    "client_function_execution_denied": True,
    "explain_plans": plans,
    "additional_performance_indexes_created": False,
    "limitation": "Small-fixture plans are not production load tests.",
}, indent=2) + "\n")
print("Saved database verification and three EXPLAIN plans.")
