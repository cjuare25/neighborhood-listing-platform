import json
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

BASE = "http://127.0.0.1:8080"
COMPOSE = [
    "docker", "compose",
    "--env-file", ".env.security.local",
    "-f", "docker-compose.prod.yml",
]
checks = []

def compose(*arguments):
    result = subprocess.run(
        COMPOSE + list(arguments),
        capture_output=True,
        text=True,
    )
    if result.returncode:
        raise RuntimeError(
            "Docker operation failed: " + " ".join(arguments)
        )

def get(path):
    try:
        response = urlopen(BASE + path, timeout=15)
    except HTTPError as error:
        response = error
    with response:
        return response.status, json.loads(response.read())

def passed(name):
    checks.append({"check": name, "passed": True})
    print("PASS:", name, flush=True)

def catalog():
    status, properties = get("/api/properties")
    assert status == 200, "Listings endpoint failed."
    status, sponsors = get("/api/sponsors")
    assert status == 200, "Sponsors endpoint failed."
    return {"properties": properties, "sponsors": sponsors}

status, ready = get("/api/ready")
assert status == 200
assert ready == {"status": "ready", "database": "connected"}
passed("Readiness confirms a PostgreSQL connection")

before = catalog()
assert len(before["properties"]["properties"]) == 3
sponsors = before["sponsors"]["sponsors"]
assert len(sponsors) == 1
assert sponsors[0]["name"] == "Down to Earth Coffee"
assert sponsors[0]["destinationUrl"].startswith("https://example.com/")
passed("Database-backed property and demonstration sponsor records load")

try:
    compose("stop", "db")
    status, unavailable = get("/api/ready")
    assert status == 503
    assert unavailable == {
        "status": "not-ready",
        "database": "unavailable",
    }
    passed("Readiness reports 503 when PostgreSQL is stopped")

    status, health = get("/api/health")
    assert status == 200
    assert health["status"] == "ok"
    passed("Liveness remains separate from database readiness")
finally:
    compose("up", "-d", "--wait", "--wait-timeout", "180", "db")

for _ in range(60):
    status, _ = get("/api/ready")
    if status == 200:
        break
    time.sleep(0.5)
else:
    raise RuntimeError("Database readiness did not recover.")

passed("Database readiness recovers after restart")

compose("down")
compose("up", "-d", "--wait", "--wait-timeout", "180")
after = catalog()
assert after == before
passed("Property and sponsor records survive container removal and restart")

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "scope": "Isolated Docker application and persistent volumes",
    "passed": True,
    "properties_before": len(before["properties"]["properties"]),
    "properties_after": len(after["properties"]["properties"]),
    "sponsors_before": len(before["sponsors"]["sponsors"]),
    "sponsors_after": len(after["sponsors"]["sponsors"]),
    "catalog_unchanged_after_restart": True,
    "checks": checks,
}
destination = Path("docs/evidence/technical/foundations.json")
destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_text(json.dumps(report, indent=2) + "\n")
print("Saved:", destination)
