import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

BASE = "http://127.0.0.1:8080"
results = []

def check(name, path, expected, *, headers=None, method="GET", data=None):
    request = Request(
        BASE + path,
        headers=headers or {},
        method=method,
        data=data,
    )
    try:
        response = urlopen(request, timeout=15)
    except HTTPError as error:
        response = error

    with response:
        status = response.status
        received_headers = response.headers
        raw = response.read().decode()
        body = json.loads(raw) if raw else None

    assert status == expected, f"{name}: expected {expected}, got {status}"
    assert received_headers.get("X-Content-Type-Options") == "nosniff", name
    assert received_headers.get("X-Frame-Options") == "DENY", name
    assert received_headers.get("X-Powered-By") is None, name

    results.append({"check": name, "status": status, "passed": True})
    print(f"PASS: {name} — HTTP {status}")
    return received_headers, body

_, body = check("Database-backed listings", "/api/properties", 200)
assert len(body["properties"]) == 3

_, body = check(
    "Valid minimum-price filter",
    "/api/properties?minPrice=700000&propertyType=single-family",
    200,
)
assert {item["id"] for item in body["properties"]} == {1, 3}

_, body = check(
    "Property-type filter",
    "/api/properties?propertyType=condo",
    200,
)
assert body["properties"] == []

check("Negative price rejected", "/api/properties?minPrice=-500", 400)
check("Unsupported type rejected", "/api/properties?propertyType=invalid", 400)
check("Duplicate filter rejected", "/api/properties?minPrice=0&minPrice=1", 400)
check(
    "SQL-shaped input rejected",
    "/api/properties?minPrice=0%20OR%201%3D1",
    400,
)

headers, _ = check(
    "Unapproved origin rejected",
    "/api/properties",
    403,
    headers={"Origin": "https://evil-hacker-site.com"},
)
assert headers.get("Access-Control-Allow-Origin") is None

headers, _ = check(
    "Approved origin accepted",
    "/api/properties",
    200,
    headers={"Origin": "http://localhost:8080"},
)
assert headers.get("Access-Control-Allow-Origin") == "http://localhost:8080"

check(
    "Approved preflight accepted",
    "/api/properties",
    204,
    method="OPTIONS",
    headers={
        "Origin": "http://localhost:8080",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "Content-Type",
    },
)

check(
    "Unsupported preflight rejected",
    "/api/properties",
    403,
    method="OPTIONS",
    headers={
        "Origin": "http://localhost:8080",
        "Access-Control-Request-Method": "DELETE",
    },
)

check(
    "Oversized request body rejected",
    "/api/properties",
    413,
    method="POST",
    headers={"Content-Type": "application/json"},
    data=b"x" * 10241,
)

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "scope": "Local hardened Docker stack on loopback port 8080",
    "passed": True,
    "checks": results,
}
Path("docs/evidence/security/http-checks.json").write_text(
    json.dumps(report, indent=2) + "\n"
)
print("Saved HTTP verification evidence.")
