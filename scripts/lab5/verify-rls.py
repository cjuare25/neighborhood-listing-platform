import json
import subprocess
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from common import request, require, login

fixtures = json.loads(Path(".lab5-private/fixtures.json").read_text())
users = fixtures["users"]
properties = fixtures["properties"]
sponsors = fixtures["sponsors"]
tokens = {name: login(user) for name, user in users.items()}
checks = []
run_id = str(uuid.uuid4())
attempt_address = "Fictional RLS Attempt " + run_id
inquiry_message = "Fictional RLS inquiry " + run_id
temporary_properties = []

def endpoint(table, record_id=None, **params):
    if record_id:
        params["id"] = "eq." + record_id
    return "/rest/v1/" + table + (
        "?" + urlencode(params) if params else ""
    )

def run(name, table, *, record_id=None, method="GET", data=None,
        actor=None, service=False, expected=(200,), **params):
    status, body, _ = request(
        endpoint(table, record_id, **params),
        method=method, data=data, token=tokens.get(actor),
        service=service,
        prefer="return=representation" if method != "GET" else None,
    )
    require(status, set(expected), name)
    return status, body

def passed(name):
    checks.append(name)
    print("PASS:", name)

def rows(table, record_id, **params):
    _, body = run(
        "Trusted state verification", table, record_id=record_id,
        service=True, **params,
    )
    assert isinstance(body, list)
    return body

def one(table, record_id):
    body = rows(table, record_id)
    assert len(body) == 1, "Expected exactly one persisted fixture row."
    return body[0]

def denied(name, table, **kwargs):
    _, body = run(name, table, expected=(401, 403), **kwargs)
    assert body["code"] == "42501", name
    passed(name)

def unchanged(name, label, *, method="PATCH", data=None, actor="owner_a"):
    record_id = properties[label]
    before = one("properties", record_id)
    _, body = run(
        name, "properties", record_id=record_id,
        method=method, data=data, actor=actor,
    )
    assert body == [], name + ": expected zero affected rows."
    assert one("properties", record_id) == before, name
    passed(name)

def property_data(owner, status="draft"):
    return {
        "owner_id": users[owner]["id"], "address": attempt_address,
        "price": 500000, "bedrooms": 2, "bathrooms": 1,
        "square_feet": 900, "status": status,
    }

try:
    _, body = run("Anonymous listing visibility", "properties", select="id,status")
    assert {row["id"] for row in body} == {
        properties["a_approved"], properties["b_approved"],
    }
    passed("Anonymous sees approved listings only")

    _, body = run("Anonymous sponsor visibility", "sponsors", select="id")
    assert {row["id"] for row in body} == {sponsors["active"]}
    passed("Anonymous sees active sponsors only")

    _, body = run("Anonymous link visibility", "property_sponsors")
    assert body == [{
        "property_id": properties["a_approved"],
        "sponsor_id": sponsors["active"],
    }]
    passed("Public associations require approved property and active sponsor")

    denied("Anonymous cannot read profiles", "profiles")
    denied("Anonymous cannot read inquiries", "inquiries")
    denied(
        "Anonymous cannot create listings", "properties",
        method="POST", data=property_data("owner_a"),
    )
    denied(
        "Anonymous cannot update listings", "properties",
        record_id=properties["a_approved"], method="PATCH", data={"price": 1},
    )
    denied(
        "Anonymous cannot delete listings", "properties",
        record_id=properties["a_approved"], method="DELETE",
    )

    # No representation requested: legitimate inquirers cannot read private rows.
    status, _, _ = request(
        endpoint("inquiries"), method="POST",
        data={
            "property_id": properties["a_approved"],
            "inquirer_email": "fictional.guest@example.invalid",
            "message": inquiry_message,
        },
        prefer="return=minimal",
    )
    require(status, {201}, "Approved-property inquiry")
    passed("Anonymous can submit an inquiry without reading its private row")

    for label in ["a_draft", "a_pending", "a_rejected"]:
        denied(
            "Inquiry rejected for " + label, "inquiries",
            method="POST", data={
                "property_id": properties[label],
                "inquirer_email": "fictional.guest@example.invalid",
                "message": inquiry_message,
            },
        )

    _, body = run(
        "Owner private read", "properties",
        record_id=properties["a_draft"], actor="owner_a",
    )
    assert len(body) == 1
    passed("Owner can read their own draft")

    _, body = run(
        "Cross-owner private read", "properties",
        record_id=properties["b_draft"], actor="owner_a",
    )
    assert body == []
    passed("Owner cannot read another owner's draft")

    before = one("properties", properties["a_draft"])
    _, body = run(
        "Own draft update", "properties",
        record_id=properties["a_draft"], method="PATCH",
        data={"price": 651000}, actor="owner_a",
    )
    assert len(body) == 1 and body[0]["price"] == 651000
    after = one("properties", properties["a_draft"])
    assert after["updated_at"] != before["updated_at"]
    passed("Owner can edit draft content; server updates updated_at")

    _, body = run(
        "Own rejected update", "properties",
        record_id=properties["b_rejected"], method="PATCH",
        data={"price": 652000}, actor="owner_b",
    )
    assert len(body) == 1
    passed("Owner can edit their own rejected listing")

    for label in ["a_approved", "a_pending", "b_draft"]:
        unchanged(
            "Forbidden content update: " + label,
            label, data={"price": 1},
        )
    for label in ["a_approved", "a_pending", "b_rejected"]:
        unchanged("Forbidden deletion: " + label, label, method="DELETE")

    for name, data in [
        ("Ownership transfer denied", {"owner_id": users["owner_b"]["id"]}),
        ("Self-approval denied", {"status": "approved"}),
        ("Timestamp assignment denied", {"created_at": "2020-01-01T00:00:00Z"}),
    ]:
        denied(
            name, "properties", record_id=properties["a_draft"],
            method="PATCH", data=data, actor="owner_a",
        )
    state = one("properties", properties["a_draft"])
    assert state["owner_id"] == users["owner_a"]["id"]
    assert state["status"] == "draft"

    denied(
        "Profile role escalation denied", "profiles",
        record_id=users["owner_a"]["id"], method="PATCH",
        data={"role": "admin"}, actor="owner_a",
    )
    assert one("profiles", users["owner_a"]["id"])["role"] == "property_owner"

    denied(
        "Cannot create another owner's listing", "properties",
        method="POST", data=property_data("owner_b"), actor="owner_a",
    )
    denied(
        "Cannot create an approved listing", "properties",
        method="POST", data=property_data("owner_a", "approved"), actor="owner_a",
    )
    denied(
        "Non-owner profile cannot create listings", "properties",
        method="POST", data=property_data("viewer"), actor="viewer",
    )

    _, body = run(
        "Own inquiry visibility", "inquiries",
        record_id=fixtures["inquiries"]["a_approved"], actor="owner_a",
    )
    assert len(body) == 1
    passed("Owner can read their property's inquiry")

    _, body = run(
        "Cross-owner inquiry visibility", "inquiries",
        record_id=fixtures["inquiries"]["a_approved"], actor="owner_b",
    )
    assert body == []
    passed("Other owner cannot read private inquiry")

    unchanged(
        "Admin JWT alone cannot bypass owner RLS",
        "a_draft", data={"price": 1}, actor="admin",
    )
    denied(
        "Admin JWT alone cannot create sponsors", "sponsors",
        method="POST", actor="admin",
        data={"name": "Fictional Unauthorized Sponsor", "tier": "gold"},
    )

    for name, data in [
        ("Negative price rejected", {"price": -1}),
        ("Control characters rejected", {"address": "\t" * 10}),
    ]:
        _, body = run(
            name, "properties", record_id=properties["a_draft"],
            method="PATCH", actor="owner_a", data=data, expected=(400,),
        )
        assert body["code"] == "23514"
        passed(name)

    # Service-role fixture operation proves an authorized administrative path.
    _, body = run(
        "Service approval", "properties",
        record_id=properties["a_draft"], method="PATCH",
        service=True, data={"status": "approved"},
    )
    assert len(body) == 1 and body[0]["status"] == "approved"
    passed("Service role can perform administrative status changes")

    run(
        "Role downgrade", "profiles",
        record_id=users["owner_a"]["id"], method="PATCH",
        service=True, data={"role": "public"},
    )
    _, body = run(
        "Downgraded private read", "properties",
        record_id=properties["a_rejected"], actor="owner_a",
    )
    assert body == []
    _, body = run(
        "Downgraded inquiry read", "inquiries",
        record_id=fixtures["inquiries"]["a_approved"], actor="owner_a",
    )
    assert body == []
    passed("Role downgrade removes private listing and inquiry access")

finally:
    # Remove only the verifier's uniquely marked submissions.
    request(
        endpoint("inquiries", message="eq." + inquiry_message),
        method="DELETE", service=True, prefer="return=minimal",
    )
    request(
        endpoint("properties", address="eq." + attempt_address),
        method="DELETE", service=True, prefer="return=minimal",
    )
    restored = subprocess.run(
        [sys.executable, "scripts/lab5/seed.py"],
        capture_output=True, text=True,
    )
    assert restored.returncode == 0, "Fixture restoration failed."

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "scope": "Actual local Supabase REST API with fictional Auth users",
    "passed": True,
    "check_count": len(checks),
    "checks": checks,
    "seed_fixtures_restored": True,
    "credentials_recorded": False,
}
destination = Path("docs/evidence/lab5/rls-http.json")
destination.write_text(json.dumps(report, indent=2) + "\n")
print("All", len(checks), "RLS checks passed.")
print("Saved:", destination)
