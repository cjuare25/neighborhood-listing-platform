import os
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import (
    HTTPRedirectHandler, Request, build_opener,
)

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab5"))
from common import request, require

BASE = os.environ.get("LAB6_BASE_URL", "http://127.0.0.1:3002")
fixtures = json.loads(Path("docs/evidence/lab6/fixtures.json").read_text())
checks = []
receipts = set()

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

opener = build_opener(NoRedirect())

def call(name, path, *, expected=200, method="GET", data=None, headers=None):
    outgoing = {"Accept": "application/json", **(headers or {})}
    if data is not None:
        outgoing["Content-Type"] = "application/json"
    req = Request(
        BASE + path, method=method, headers=outgoing,
        data=None if data is None else json.dumps(data).encode(),
    )
    try:
        response = opener.open(req, timeout=30)
    except HTTPError as error:
        response = error
    with response:
        status = response.status
        response_headers = {key.lower(): value for key, value in response.headers.items()}
        raw = response.read()
    assert status == expected, (
        f"{name}: expected HTTP {expected}; got {status}."
    )
    body = json.loads(raw) if raw else None
    checks.append({"name": name, "http_status": status, "passed": True})
    print("PASS:", name)
    return body, response_headers

def match_path(label):
    return "/api/lab6/match?" + urlencode({
        "propertyId": fixtures[label]["property_id"],
    })

def click_path(token):
    return "/api/lab6/click?" + urlencode({"receipt": token})

def campaign_patch(data):
    status, _, _ = request(
        "/rest/v1/contextual_sponsor_campaigns?id=eq."
        + fixtures["exact"]["campaign_id"],
        method="PATCH", data=data, service=True, prefer="return=minimal",
    )
    require(status, {200, 204}, "Modify fictional campaign")

def event_rows(receipt_id):
    status, rows, _ = request(
        "/rest/v1/contextual_sponsor_events?"
        + urlencode({"receipt_id": "eq." + receipt_id, "select": "*"}),
        service=True,
    )
    require(status, {200}, "Read synthetic events")
    return rows

try:
    matched = {}
    for label in ["exact", "nearby", "house"]:
        body, headers = call(
            label + " fixture produces its expected outcome",
            match_path(label),
        )
        assert "no-store" in headers.get("cache-control", "")
        assert body["demonstration"] is True
        assert "PRIVATE LAB6 NOTE" not in json.dumps(body)
        if label == "house":
            assert body["status"] == "house"
            assert "receipt" not in body
        else:
            assert body["status"] == "matched"
            assert body["sponsor"]["matchKind"] == fixtures[label]["expected_match"]
            assert body["sponsor"]["id"] == fixtures[label]["sponsor_id"]
            assert body["disclosure"] == "Sponsored · Demonstration sponsor"
            assert "destinationUrl" not in body["sponsor"]
            matched[label] = body
            payload = json.loads(__import__("base64").urlsafe_b64decode(
                body["receipt"].split(".")[1] + "==",
            ))
            receipts.add(payload["receiptId"])

    assert matched["nearby"]["sponsor"]["geographySource"] == "synthetic_fixture"
    exact = matched["exact"]
    token = exact["receipt"]
    receipt_id = json.loads(__import__("base64").urlsafe_b64decode(
        token.split(".")[1] + "==",
    ))["receiptId"]

    body, _ = call(
        "Rendered placement records an impression",
        "/api/lab6/impression", method="POST", data={"receipt": token},
    )
    assert body["recorded"] is True
    body, _ = call(
        "Repeated impression receipt is deduplicated",
        "/api/lab6/impression", method="POST", data={"receipt": token},
    )
    assert body["recorded"] is False

    call("HEAD does not count as a click",
         click_path(token), method="HEAD", expected=405)
    assert len(event_rows(receipt_id)) == 1

    for name in ["Approved stored destination redirects", "Repeated click is safe"]:
        _, headers = call(name, click_path(token), expected=302)
        assert headers["location"] == "https://example.com/?lab6=exact"
        assert headers.get("referrer-policy") == "no-referrer"
        assert "no-store" in headers.get("cache-control", "")

    rows = event_rows(receipt_id)
    assert len(rows) == 2
    assert {row["event_type"] for row in rows} == {"impression", "click"}
    assert all(row["sponsor_id"] == fixtures["exact"]["sponsor_id"] for row in rows)
    assert all(row["occurred_at"] for row in rows)
    assert all(set(row) == {
        "receipt_id", "event_type", "campaign_id", "sponsor_id",
        "placement", "occurred_at", "zip_code", "geography_mode",
        "geography_source", "match_kind",
    } for row in rows)

    call("Destination URL overrides are rejected",
         click_path(token) + "&url=https://unapproved.example/", expected=400)
    call("Repeated query parameters are rejected",
         match_path("exact") + "&propertyId=" + fixtures["exact"]["property_id"],
         expected=400)
    call("Client ZIP overrides are rejected",
         match_path("exact") + "&zipCode=99999", expected=400)
    call("Unapproved browser origin is rejected",
         match_path("exact"), expected=403,
         headers={"Origin": "https://unapproved.example"})
    call("Forged receipt is rejected",
         "/api/lab6/click?receipt=v1.forged.invalid", expected=400)
    call("Extra identifying event fields are rejected",
         "/api/lab6/impression", method="POST", expected=400,
         data={"receipt": token, "ipAddress": "127.0.0.1"})

    changes = [
        ("Paused campaign", {"active": False}, {"active": True}),
        ("Unapproved campaign", {"approval_status": "PENDING"},
         {"approval_status": "APPROVED"}),
        ("Unsafe stored destination",
         {"destination_url": "https://unapproved.example/"},
         {"destination_url": "https://example.com/?lab6=exact"}),
        ("Expired campaign",
         {"starts_at": "2019-01-01T00:00:00.000Z",
          "ends_at": "2020-01-01T00:00:00.000Z"},
         {"starts_at": "2020-01-01T00:00:00.000Z",
          "ends_at": "2099-01-01T00:00:00.000Z"}),
    ]
    for name, change, restore in changes:
        try:
            campaign_patch(change)
            call(name + " cannot redirect", click_path(token), expected=410)
            body, _ = call(name + " produces a house outcome", match_path("exact"))
            assert body["status"] == "house"
        finally:
            campaign_patch(restore)

finally:
    for receipt_id in receipts:
        status, _, _ = request(
            "/rest/v1/contextual_sponsor_events?"
            + urlencode({"receipt_id": "eq." + receipt_id}),
            method="DELETE", service=True, prefer="return=minimal",
        )
        require(status, {200, 204}, "Remove temporary test events")
        assert event_rows(receipt_id) == []

root = Path("docs/evidence/lab6")
(root / "api-integration.json").write_text(json.dumps({
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "scope": "Local HTTP routes and real Supabase PostgreSQL",
    "passed": True,
    "check_count": len(checks),
    "checks": checks,
    "temporary_events_removed": True,
    "credentials_recorded": False,
}, indent=2) + "\n")
print("Saved: docs/evidence/lab6/api-integration.json")
