import json
import subprocess
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from common import request, require, login, PUBLIC_KEY, SERVICE_KEY

fixtures = json.loads(Path(".lab5-private/fixtures.json").read_text())
tokens = {
    name: login(user) for name, user in fixtures["users"].items()
}
properties = fixtures["properties"]
base = "http://127.0.0.1:3002/api/lab5/properties"
checks = []
address = "Fictional API Lab " + str(uuid.uuid4())

def call(name, method="GET", suffix="", *, actor=None, data=None,
         expected=200, raw=None, content_type="application/json", origin=None):
    headers = {}
    if actor:
        headers["Authorization"] = "Bearer " + tokens[actor]
    if origin:
        headers["Origin"] = origin
    payload = raw
    if data is not None:
        payload = json.dumps(data).encode()
    if payload is not None:
        headers["Content-Type"] = content_type

    req = Request(base + suffix, method=method, headers=headers, data=payload)
    try:
        response = urlopen(req, timeout=30)
    except HTTPError as error:
        response = error

    with response:
        status = response.status
        cache = response.headers.get("Cache-Control")
        text = response.read().decode()
        body = json.loads(text) if text else None

    assert status == expected, f"{name}: expected HTTP {expected}; got {status}."
    for secret in [PUBLIC_KEY, SERVICE_KEY, *tokens.values()]:
        assert secret not in text, "A credential appeared in an API response."

    if expected in {200, 201}:
        assert cache == "private, no-store"
    checks.append({"check": name, "status": status, "passed": True})
    print("PASS:", name, "— HTTP", status)
    return body

def trusted_row(record_id):
    status, rows, _ = request(
        "/rest/v1/properties?" + urlencode({
            "id": "eq." + record_id,
            "select": "id,owner_id,price,status",
        }), service=True,
    )
    require(status, {200}, "Trusted state verification")
    assert len(rows) == 1
    return rows[0]

data = {
    "address": address, "price": 600000, "bedrooms": 2,
    "bathrooms": 1.5, "square_feet": 1100,
}

try:
    body = call("Public GET returns approved listings")
    assert {row["id"] for row in body["properties"]} == {
        properties["a_approved"], properties["b_approved"],
    }
    expected_columns = {
        "id", "address", "price", "bedrooms", "bathrooms",
        "square_feet", "status", "created_at", "updated_at",
    }
    assert all(set(row) == expected_columns for row in body["properties"])

    call("Caller cannot expand selected columns", suffix="?select=*", expected=400)
    call(
        "Unapproved origin is rejected",
        origin="https://unapproved.invalid", expected=403,
    )
    call(
        "Anonymous cannot create a listing", "POST",
        data=data, expected=401,
    )
    call(
        "Public-profile user cannot create a listing", "POST",
        actor="viewer", data=data, expected=403,
    )
    call(
        "Client cannot assign an owner", "POST", actor="owner_a",
        data={**data, "owner_id": fixtures["users"]["owner_b"]["id"]},
        expected=400,
    )
    call(
        "Client cannot create an approved listing", "POST", actor="owner_a",
        data={**data, "status": "approved"}, expected=400,
    )
    call(
        "Invalid numeric input is rejected", "POST", actor="owner_a",
        data={**data, "price": -1}, expected=400,
    )
    call(
        "Malformed JSON is rejected", "POST", actor="owner_a",
        raw=b"{", expected=400,
    )
    call(
        "Wrong content type is rejected", "POST", actor="owner_a",
        raw=b"example", content_type="text/plain", expected=415,
    )
    call(
        "Oversized body is rejected", "POST", actor="owner_a",
        data={**data, "address": "x" * 11000}, expected=413,
    )

    created = call(
        "Owner creates a server-owned draft", "POST",
        actor="owner_a", data=data, expected=201,
    )["property"]
    record_id = created["id"]
    stored = trusted_row(record_id)
    assert stored["owner_id"] == fixtures["users"]["owner_a"]["id"]
    assert stored["status"] == "draft"

    call(
        "Owner edits permitted draft content", "PATCH", "/" + record_id,
        actor="owner_a", data={"price": 600123.45},
    )
    assert trusted_row(record_id)["price"] == 600123.45

    for label in ["b_draft", "a_approved", "a_pending"]:
        before = trusted_row(properties[label])
        call(
            "Forbidden owner edit: " + label,
            "PATCH", "/" + properties[label],
            actor="owner_a", data={"price": 1}, expected=404,
        )
        assert trusted_row(properties[label]) == before

    call(
        "Owner cannot elevate status", "PATCH", "/" + record_id,
        actor="owner_a", data={"status": "approved"}, expected=400,
    )
    call(
        "Owner cannot transfer ownership", "PATCH", "/" + record_id,
        actor="owner_a",
        data={"owner_id": fixtures["users"]["owner_b"]["id"]},
        expected=400,
    )
    call(
        "Empty patch is rejected", "PATCH", "/" + record_id,
        actor="owner_a", data={}, expected=400,
    )
    call(
        "Invalid UUID is rejected", "PATCH", "/not-a-uuid",
        actor="owner_a", data={"price": 1}, expected=400,
    )
    call(
        "Anonymous cannot patch", "PATCH", "/" + record_id,
        data={"price": 1}, expected=401,
    )

    approved = call(
        "Verified administrator can approve through server authorization",
        "PATCH", "/" + record_id,
        actor="admin", data={"status": "approved"},
    )["property"]
    assert approved["status"] == "approved"
    assert trusted_row(record_id)["status"] == "approved"

    call(
        "Owner cannot edit after administrative approval",
        "PATCH", "/" + record_id,
        actor="owner_a", data={"price": 1}, expected=404,
    )
    body = call("Approved persisted record appears in public GET")
    assert record_id in {row["id"] for row in body["properties"]}

finally:
    status, _, _ = request(
        "/rest/v1/properties?" + urlencode({"address": "eq." + address}),
        method="DELETE", service=True, prefer="return=minimal",
    )
    require(status, {200, 204}, "Temporary property cleanup")
    result = subprocess.run(
        [sys.executable, "scripts/lab5/seed.py"],
        capture_output=True, text=True,
    )
    assert result.returncode == 0, "Fixture restoration failed."

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "scope": "Next.js routes backed by local Supabase and fictional users",
    "passed": True,
    "check_count": len(checks),
    "checks": checks,
    "fixture_cleanup_completed": True,
    "responses_checked_for_credentials": True,
}
destination = Path("docs/evidence/lab5/crud-api.json")
destination.write_text(json.dumps(report, indent=2) + "\n")
print("Saved:", destination)
