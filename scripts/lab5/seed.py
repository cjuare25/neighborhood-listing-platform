import json
import secrets
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from common import request, require, write_private

private = Path(".lab5-private/fixtures.json")
fixtures = json.loads(private.read_text()) if private.exists() else {"users": {}}

accounts = {
    "owner_a": "property_owner",
    "owner_b": "property_owner",
    "admin": "admin",
    "viewer": "public",
}

for label, role in accounts.items():
    existing = fixtures["users"].get(label)
    found = False
    if existing:
        status, body, _ = request(
            "/auth/v1/admin/users/" + existing["id"], service=True,
        )
        require(status, {200, 404}, "Check fictional account")
        found = status == 200

    if not found:
        email = "lab5." + label.replace("_", "-") + "@example.invalid"
        password = secrets.token_urlsafe(32) + "aA1!"
        status, body, _ = request(
            "/auth/v1/admin/users", method="POST", service=True,
            data={
                "email": email,
                "password": password,
                "email_confirm": True,
            },
        )
        require(status, {200, 201}, "Create fictional account")
        user = body.get("user", body)
        assert user.get("id"), "Expected fictional account ID."
        fixtures["users"][label] = {
            "id": user["id"], "email": email, "password": password,
        }
        write_private(private, fixtures)

def identity(label):
    return str(uuid.uuid5(
        uuid.NAMESPACE_URL, "https://example.invalid/lab5/" + label,
    ))

def upsert(table, rows, conflict="id"):
    status, _, _ = request(
        "/rest/v1/" + table + "?" + urlencode({"on_conflict": conflict}),
        method="POST", service=True, data=rows,
        prefer="resolution=merge-duplicates,return=minimal",
    )
    require(status, {200, 201, 204}, "Seed " + table)

upsert("profiles", [
    {"id": fixtures["users"][label]["id"], "role": role}
    for label, role in accounts.items()
])

states = {
    "a_draft": ("owner_a", "draft"),
    "a_approved": ("owner_a", "approved"),
    "a_pending": ("owner_a", "pending"),
    "a_rejected": ("owner_a", "rejected"),
    "b_draft": ("owner_b", "draft"),
    "b_approved": ("owner_b", "approved"),
    "b_rejected": ("owner_b", "rejected"),
}
fixtures["properties"] = {
    label: identity("property/" + label) for label in states
}
upsert("properties", [
    {
        "id": fixtures["properties"][label],
        "owner_id": fixtures["users"][owner]["id"],
        "address": f"{101 + index} Fictional Lab Lane, Pasadena, CA",
        "price": 650000,
        "bedrooms": 3,
        "bathrooms": 2,
        "square_feet": 1400,
        "status": state,
    }
    for index, (label, (owner, state)) in enumerate(states.items())
])

fixtures["sponsors"] = {
    label: identity("sponsor/" + label) for label in ["active", "inactive"]
}
upsert("sponsors", [
    {
        "id": fixtures["sponsors"][label],
        "name": "Fictional Lab Sponsor " + label,
        "tier": "gold",
        "active_status": label == "active",
    }
    for label in fixtures["sponsors"]
])

upsert("property_sponsors", [
    {
        "property_id": fixtures["properties"][property_label],
        "sponsor_id": fixtures["sponsors"][sponsor_label],
    }
    for property_label, sponsor_label in [
        ("a_approved", "active"),
        ("a_approved", "inactive"),
        ("a_draft", "active"),
    ]
], conflict="property_id,sponsor_id")

fixtures["inquiries"] = {
    label: identity("inquiry/" + label)
    for label in ["a_approved", "b_approved"]
}
upsert("inquiries", [
    {
        "id": inquiry_id,
        "property_id": fixtures["properties"][label],
        "inquirer_email": "fictional.buyer@example.invalid",
        "message": "Fictional inquiry for database access testing.",
    }
    for label, inquiry_id in fixtures["inquiries"].items()
])
write_private(private, fixtures)

params = {
    "select": "id,status",
    "id": "in.(" + ",".join(fixtures["properties"].values()) + ")",
}
status, rows, _ = request("/rest/v1/properties?" + urlencode(params))
require(status, {200}, "Anonymous approved-property read")
assert {row["id"] for row in rows} == {
    fixtures["properties"]["a_approved"],
    fixtures["properties"]["b_approved"],
}

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "data_type": "FICTIONAL LOCAL LAB FIXTURES",
    "passed": True,
    "auth_users_created_or_reused": 4,
    "profiles": 4,
    "properties": 7,
    "sponsors": 2,
    "property_sponsors": 3,
    "inquiries": 2,
    "anonymous_visible_fixture_properties": len(rows),
    "credentials_recorded_in_evidence": False,
}
destination = Path("docs/evidence/lab5/seed.json")
destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
print("Saved:", destination)
print("Fictional account passwords remain in ignored private storage.")
