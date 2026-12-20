import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab5"))
from common import request, require, login

BASE = "http://127.0.0.1:3003"
ROOT = Path("docs/evidence/appsec-wcag")
ROOT.mkdir(parents=True, exist_ok=True)
fixtures = json.loads(Path(".lab5-private/fixtures.json").read_text())
own_id = fixtures["properties"]["a_draft"]
other_id = fixtures["properties"]["b_draft"]
checks = []
completed = False

def record(audit, name, status, body, passed, headers=None):
    entry = {
        "audit": audit, "test": name, "http_status": status,
        "response": body, "passed": passed,
    }
    if headers:
        entry["headers"] = headers
    checks.append(entry)
    print(
        ("PASS" if passed else "FAIL") + ": " + name
        + " — HTTP " + str(status) + " " + json.dumps(body),
        flush=True,
    )
    assert passed, name + " did not meet the expected result."

def app(audit, name, path, expected, *, method="GET", data=None,
        token=None, origin=None):
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = "Bearer " + token
    if origin:
        headers["Origin"] = origin
    req = Request(
        BASE + path, method=method, headers=headers,
        data=None if data is None else json.dumps(data).encode(),
    )
    try:
        response = urlopen(req, timeout=15)
    except HTTPError as error:
        response = error
    with response:
        status = response.status
        selected_headers = {
            key.lower(): value for key, value in response.headers.items()
            if key.lower() in {
                "cache-control", "www-authenticate",
                "x-content-type-options", "x-frame-options",
                "content-security-policy", "referrer-policy",
                "x-powered-by", "access-control-allow-origin",
            }
        }
        raw = response.read()
    try:
        body = json.loads(raw) if raw else None
    except ValueError:
        body = {"format": "non-JSON response; body omitted"}
    record(
        audit, name, status, body, status == expected, selected_headers,
    )
    return body, selected_headers

def row(record_id):
    status, rows, _ = request(
        "/rest/v1/properties?" + urlencode({
            "id": "eq." + record_id,
            "select": "id,owner_id,address,price,status,updated_at",
        }),
        service=True,
    )
    require(status, {200}, "Read fictional audit fixture")
    assert len(rows) == 1
    return rows[0]

before = {record_id: row(record_id) for record_id in [own_id, other_id]}
assert all("Fictional" in value["address"] for value in before.values())
assert before[own_id]["owner_id"] != before[other_id]["owner_id"]
assert before[own_id]["status"] in {"draft", "rejected"}
assert before[other_id]["status"] in {"draft", "rejected"}
token = login(fixtures["users"]["owner_a"])

try:
    app(
        "A01:2025", "Anonymous listing modification is rejected",
        "/api/lab5/properties/" + other_id, 401,
        method="PATCH", data={"address": "Fictional blocked audit update"},
    )

    app(
        "A01:2025", "Owner cannot modify another owner's draft",
        "/api/lab5/properties/" + other_id, 404,
        method="PATCH", token=token,
        data={"address": "Fictional blocked audit update"},
    )
    assert row(other_id) == before[other_id]

    status, body, _ = request(
        "/rest/v1/properties?" + urlencode({
            "id": "eq." + other_id, "select": "id,address",
        }),
        method="PATCH", token=token,
        data={"address": "Fictional blocked direct RLS update"},
        prefer="return=representation",
    )
    record(
        "A01:2025", "Direct RLS update affects zero other-owner rows",
        status, body, status == 200 and body == [],
    )
    assert row(other_id) == before[other_id]

    app(
        "A01:2025", "Owner cannot self-approve through the application",
        "/api/lab5/properties/" + own_id, 400,
        method="PATCH", token=token, data={"status": "approved"},
    )

    app(
        "A05:2025", "SQL-like text is rejected in numeric price",
        "/api/lab5/properties/" + own_id, 400,
        method="PATCH", token=token, data={"price": "0 OR 1=1"},
    )

    app(
        "A05:2025", "Object payload is rejected in numeric price",
        "/api/lab5/properties/" + own_id, 400,
        method="PATCH", token=token, data={"price": {"$gt": 0}},
    )

    bad_id = quote(own_id + "' OR '1'='1", safe="")
    app(
        "A05:2025", "SQL-like identifier is rejected before database access",
        "/api/lab5/properties/" + bad_id, 400,
        method="PATCH", token=token, data={"price": 1},
    )
    assert row(own_id) == before[own_id]

    _, headers = app(
        "A02:2025", "Unapproved browser origin is rejected",
        "/api/lab5/properties", 403,
        origin="https://unapproved.example",
    )
    assert "access-control-allow-origin" not in headers

    _, headers = app(
        "A02:2025", "Security headers are present on the application",
        "/", 200, method="HEAD",
    )
    assert headers.get("x-content-type-options") == "nosniff"
    assert headers.get("x-frame-options") == "DENY"
    assert "frame-ancestors 'none'" in headers.get("content-security-policy", "")
    assert "x-powered-by" not in headers

    for record_id, original in before.items():
        assert row(record_id) == original, "A fictional fixture changed."

    completed = True

finally:
    # Restore mutable fixture fields only if an unexpected write occurred.
    for record_id, original in before.items():
        current = row(record_id)
        fields = ["owner_id", "address", "price", "status"]
        if any(current[key] != original[key] for key in fields):
            status, _, _ = request(
                "/rest/v1/properties?id=eq." + record_id,
                method="PATCH", service=True,
                data={key: original[key] for key in fields},
                prefer="return=minimal",
            )
            require(status, {200, 204}, "Restore fictional fixture")

    (ROOT / "security-http.json").write_text(json.dumps({
        "tested_at_utc": datetime.now(timezone.utc).isoformat(),
        "scope": "Local production runtime and fictional Supabase fixtures",
        "passed": completed,
        "checks": checks,
        "credentials_recorded": False,
    }, indent=2) + "\n")

print("PASS: blocked requests left both fictional records unchanged.")
print("Saved: docs/evidence/appsec-wcag/security-http.json")
