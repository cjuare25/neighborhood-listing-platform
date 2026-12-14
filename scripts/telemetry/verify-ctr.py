import json
import re
import subprocess
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

COMPOSE = [
    "docker", "compose", "--env-file", ".env.security.local",
    "-f", "docker-compose.prod.yml",
]
SPONSOR = 2_000_000_001
BASE = "http://127.0.0.1:8080/api/analytics"
checks = []

GUARD = """
DO $$
BEGIN
  IF current_database() <> 'neighborhood_chaos'
     OR current_user <> 'security_owner' THEN
    RAISE EXCEPTION 'Requires the isolated audit database owner.';
  END IF;
END $$;
"""

def sql(text):
    result = subprocess.run(
        COMPOSE + [
            "exec", "-T", "db", "psql", "-X", "-q", "-A", "-t",
            "-v", "ON_ERROR_STOP=1",
            "-U", "security_owner", "-d", "neighborhood_chaos",
        ],
        input=text, text=True, capture_output=True,
    )
    if result.returncode:
        raise RuntimeError("Isolated database verification command failed.")
    return result.stdout.strip()

def passed(name):
    checks.append(name)
    print("PASS:", name)

def literal(value):
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"

def insert(table, columns, values):
    return (
        "INSERT INTO public." + table + " (" + ",".join(columns)
        + ") VALUES (" + ",".join(map(literal, values))
        + ") ON CONFLICT (id) DO NOTHING;\n"
    )

settings = {}
for line in Path(".env.security.local").read_text().splitlines():
    if "=" in line and not line.startswith("#"):
        key, value = line.split("=", 1)
        settings[key] = value

token = settings.get("ANALYTICS_AUDIT_TOKEN", "")
assert re.fullmatch(r"[a-f0-9]{64}", token), "Configure the audit credential first."

def request(expected, *, authorized=True, extra_headers=None, params=None):
    if params is None:
        params = {
            "start": "2026-01-01",
            "end": "2026-01-02",
            "sponsorId": SPONSOR,
        }
    headers = {"Authorization": "Bearer " + token} if authorized else {}
    headers.update(extra_headers or {})
    req = Request(BASE + "?" + urlencode(params, doseq=True), headers=headers)

    try:
        response = urlopen(req, timeout=15)
    except HTTPError as error:
        response = error

    with response:
        status = response.status
        cache = response.headers.get("Cache-Control", "")
        body = json.loads(response.read().decode())

    assert status == expected, f"Expected HTTP {expected}; received {status}."
    if expected == 200:
        assert cache == "private, no-store"
    return body

request(401, authorized=False)
passed("Missing authorization is rejected")

request(401, extra_headers={"Authorization": "Bearer invalid"})
passed("Incorrect authorization is rejected")

request(403, extra_headers={"Origin": "https://unapproved.invalid"})
passed("Unapproved browser origin is rejected")

request(400, params={
    "start": "2026-01-01", "end": "2026-01-02",
    "sponsorId": [SPONSOR, 1],
})
passed("Repeated sponsor parameters are rejected")

existing = sql(f"SELECT COUNT(*) FROM public.sponsors WHERE id = {SPONSOR};")
assert existing == "0", "Reserved fixture sponsor already exists; preserved it."

permissions = sql("""
SELECT
  has_table_privilege('security_reader', 'public.ad_impressions', 'SELECT')
  AND has_table_privilege('security_reader', 'public.analytics_events', 'SELECT')
  AND NOT has_table_privilege('security_reader', 'public.ad_impressions', 'INSERT')
  AND NOT has_table_privilege('security_reader', 'public.analytics_events', 'INSERT');
""")
assert permissions == "t"
passed("Application account can read telemetry but cannot insert it")

ids = [str(uuid.uuid4()) for _ in range(10)]
session = str(uuid.uuid4())
start = datetime(2026, 1, 1, tzinfo=timezone.utc)

def timestamp(seconds):
    return (start + timedelta(seconds=seconds)).isoformat()

# A: two eligible impressions; repeated clicks on the first count once.
# B: two eligible impressions; all linked clicks must be excluded.
# Other impressions exercise flags, boundaries, and sponsor isolation.
offsets = [0, 3600, 7200, 10800, 100, 100, 100, -1, 86400, 100]
statements = [
    insert("sponsors", [
        "id", "name", "tier", "destination_url",
        "banner_url", "banner_alt", "status",
    ], [
        SPONSOR, "Synthetic telemetry audit fixture", "GOLD",
        "https://example.com/audit",
        "/assets/business-partner.jpg", "Synthetic audit fixture", "REJECTED",
    ])
]

for index, impression_id in enumerate(ids):
    area = "audit-fixture:Pasadena-A" if index < 2 else "audit-fixture:Pasadena-B"
    statements.append(insert("ad_impressions", [
        "id", "sponsor_id", "property_id", "neighborhood_key",
        "session_id", "occurred_at", "is_test", "is_bot", "analytics_allowed",
    ], [
        impression_id, 1 if index == 9 else SPONSOR, 2, area,
        session, timestamp(offsets[index]),
        index == 4, index == 5, index != 6,
    ]))

event_ids = []

def click(index, seconds, *, is_test=False, is_bot=False, allowed=True):
    event_id = str(uuid.uuid4())
    event_ids.append(event_id)
    statement = insert("analytics_events", [
        "id", "event_name", "impression_id", "occurred_at",
        "is_test", "is_bot", "analytics_allowed",
    ], [
        event_id, "ad_clicked", ids[index], timestamp(seconds),
        is_test, is_bot, allowed,
    ])
    statements.append(statement)
    return statement

replayed_event = click(0, 1)
statements.append(replayed_event)
click(0, 2)
click(2, 7201, is_test=True)
click(2, 7202, is_bot=True)
click(2, 7203, allowed=False)
click(3, 10799)
click(3, 86400)

for index in range(4, 10):
    click(index, max(offsets[index] + 1, 1))

result = None
cleanup_ok = False

try:
    sql("BEGIN;\n" + GUARD + "\n".join(statements) + "\nCOMMIT;")

    replay_count = sql(
        "SELECT COUNT(*) FROM public.analytics_events WHERE id = "
        + literal(event_ids[0]) + "::uuid;"
    )
    assert replay_count == "1"
    passed("A retried event ID is stored only once")

    result = request(200)
    actual = {
        row["neighborhood_key"]: (
            row["impressions"],
            row["clicked_impressions"],
            row["ctr_percent"],
        )
        for row in result["neighborhoods"]
    }

    assert actual == {
        "audit-fixture:Pasadena-A": (2, 1, "50.00"),
        "audit-fixture:Pasadena-B": (2, 0, "0.00"),
    }, actual

    passed("Distinct clicked-impression CTR is 50.00%, despite repeated clicks")
    passed("Eligible impressions with no eligible clicks return 0.00%")
    passed("Test, bot, and analytics-disallowed records are excluded")
    passed("Start boundary is included; end and pre-impression clicks are excluded")
    passed("Other sponsors do not contaminate the result")

    empty = request(200, params={
        "start": "2025-01-01", "end": "2025-01-02", "sponsorId": SPONSOR,
    })
    assert empty["neighborhoods"] == []
    passed("No eligible impressions produces no rate rather than a false 0%")

finally:
    id_list = ",".join(literal(value) + "::uuid" for value in ids)
    sql(
        "BEGIN;\n" + GUARD
        + "DELETE FROM public.analytics_events WHERE impression_id IN ("
        + id_list + ");\n"
        + "DELETE FROM public.ad_impressions WHERE id IN (" + id_list + ");\n"
        + f"DELETE FROM public.sponsors WHERE id = {SPONSOR};\nCOMMIT;"
    )
    cleanup_ok = sql(
        f"SELECT COUNT(*) FROM public.sponsors WHERE id = {SPONSOR};"
    ) == "0"

assert cleanup_ok
passed("Temporary synthetic fixtures were removed")

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "data_type": "SYNTHETIC AUDIT FIXTURES — NOT BUSINESS PERFORMANCE",
    "scope": "Actual HTTP route and isolated PostgreSQL database",
    "passed": True,
    "checks": checks,
    "synthetic_result": result,
    "fixtures_removed": cleanup_ok,
    "credential_values_recorded": False,
}

destination = Path("docs/evidence/telemetry/ctr-integration.json")
destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_text(json.dumps(report, indent=2) + "\n")
print("Saved:", destination)
