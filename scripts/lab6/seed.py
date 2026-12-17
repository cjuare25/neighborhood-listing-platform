import json
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lab5"))
from common import request, require

def identity(label):
    return str(uuid.uuid5(
        uuid.NAMESPACE_URL,
        "https://example.invalid/lab6/" + label,
    ))

def upsert(table, rows, conflict="id"):
    status, _, _ = request(
        "/rest/v1/" + table + "?on_conflict=" + conflict,
        method="POST",
        data=rows,
        service=True,
        prefer="resolution=merge-duplicates,return=minimal",
    )
    require(status, {200, 201, 204}, "Seed " + table)

status, owners, _ = request(
    "/rest/v1/profiles?select=id&role=eq.property_owner&order=id&limit=1",
    service=True,
)
require(status, {200}, "Find fictional owner")
assert owners, "Run scripts/lab5/seed.py first."
owner_id = owners[0]["id"]

examples = [
    ("exact", "91101", "exact_zip"),
    ("nearby", "91104", "nearby"),
    ("house", "99999", None),
]

properties = []
areas = []
for index, (label, zip_code, _) in enumerate(examples):
    property_id = identity("property-" + label)
    properties.append({
        "id": property_id,
        "owner_id": owner_id,
        "address": f"{601 + index} Fictional Sponsor Demo Lane",
        "price": 650000,
        "bedrooms": 3,
        "bathrooms": 2,
        "square_feet": 1400,
        "status": "approved",
    })
    areas.append({
        "property_id": property_id,
        "zip_code": zip_code,
        "geography_mode": "synthetic_demo",
    })

upsert("properties", properties)
upsert("contextual_property_areas", areas, "property_id")

upsert("sponsors", [
    {
        "id": identity("sponsor-" + label),
        "name": "Fictional " + name + " Partner",
        "tier": "gold",
        "active_status": True,
    }
    for label, name in [("exact", "Exact ZIP"), ("nearby", "Nearby")]
])

campaigns = []
for label, primary_zip, radius in [
    ("exact", "91101", 0),
    ("nearby", "91103", 3),
]:
    campaigns.append({
        "id": identity("campaign-" + label),
        "sponsor_id": identity("sponsor-" + label),
        "approval_status": "APPROVED",
        "active": True,
        "placement": "property_detail",
        "starts_at": "2020-01-01T00:00:00.000Z",
        "ends_at": "2099-01-01T00:00:00.000Z",
        "primary_zip": primary_zip,
        "radius_miles": radius,
        "priority": 10,
        "approved_host": "example.com",
        "destination_url": "https://example.com/?lab6=" + label,
        "internal_notes": "PRIVATE LAB6 NOTE: must never appear in API output.",
    })

upsert("contextual_sponsor_campaigns", campaigns)
upsert("contextual_campaign_zip_scopes", [{
    "campaign_id": identity("campaign-nearby"),
    "zip_code": "91104",
    "distance_miles": 1.5,
    "source": "synthetic_fixture",
}], "campaign_id,zip_code")

checks = []
fixtures = {}
for label, zip_code, expected in examples:
    property_id = identity("property-" + label)
    status, body, _ = request(
        "/rest/v1/rpc/lab6_sponsor_context",
        method="POST",
        service=True,
        data={
            "p_property_id": property_id,
            "p_placement": "property_detail",
            "p_at": "2026-12-17T12:00:00.000Z",
        },
    )
    require(status, {200}, "Query " + label)
    assert isinstance(body, dict), "Expected contextual response."
    assert body["zipCode"] == zip_code
    assert body["geographyMode"] == "synthetic_demo"
    candidates = body["candidates"]
    assert len(candidates) == (0 if expected is None else 1)
    assert "internal_notes" not in json.dumps(body)
    assert "PRIVATE LAB6 NOTE" not in json.dumps(body)

    if expected is not None:
        assert candidates[0]["campaignId"] == identity("campaign-" + label)
    if label == "nearby":
        assert candidates[0]["nearby"][0]["source"] == "synthetic_fixture"

    fixtures[label] = {
        "property_id": property_id,
        "zip_code": zip_code,
        "expected_match": expected,
        "campaign_id": identity("campaign-" + label) if expected else None,
        "sponsor_id": identity("sponsor-" + label) if expected else None,
    }
    checks.append({
        "example": label,
        "eligible_candidate_count": len(candidates),
        "internal_notes_excluded": True,
    })
    print("PASS: fictional", label, "query outcome")

root = Path("docs/evidence/lab6")
root.mkdir(parents=True, exist_ok=True)
(root / "fixtures.json").write_text(json.dumps(fixtures, indent=2) + "\n")
(root / "seed.json").write_text(json.dumps({
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "passed": True,
    "data_type": "FICTIONAL LOCAL LAB FIXTURES",
    "geographic_distances": "SYNTHETIC: not measured real-world distances",
    "checks": checks,
}, indent=2) + "\n")
print("Saved Lab 6 fixture identifiers and seed evidence.")
