import hashlib
import json
import re
import subprocess
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

root = Path("docs/evidence/lab7")
publication = json.loads(Path(
    "content/lab7/approved/publications.json"
).read_text())[0]
assets = json.loads(Path(
    "content/lab7/approved/assets.json"
).read_text())

name = "lab7-verification-" + uuid.uuid4().hex[:10]
container = None
checks = []
passed = False

def record(name, **details):
    checks.append({"test": name, "passed": True, **details})
    print("PASS:", name, json.dumps(details), flush=True)

try:
    container = subprocess.check_output([
        "docker", "run", "--detach", "--rm",
        "--name", name,
        "--publish", "127.0.0.1::3000",
        "--env", "CHAOS_DATABASE_ENABLED=false",
        "--env", "SECURITY_HARDENING_ENABLED=false",
        "--env", "SECURITY_REDIS_URL=",
        "--env", "TRUST_PROXY=false",
        "neighborhood-lab7:verify",
    ], text=True).strip()
    assert re.fullmatch(r"[a-f0-9]{64}", container)

    mapping = subprocess.check_output([
        "docker", "port", container, "3000/tcp",
    ], text=True).strip()
    assert mapping.startswith("127.0.0.1:")
    base = "http://" + mapping

    deadline = time.monotonic() + 60
    while time.monotonic() < deadline:
        try:
            with urlopen(base + "/api/health", timeout=2) as response:
                if response.status == 200:
                    break
        except Exception:
            pass
        time.sleep(0.3)
    else:
        raise RuntimeError("Temporary container did not become healthy.")
    record("Container health", httpStatus=200)

    with urlopen(base + "/api/lab7/offer", timeout=10) as response:
        body = json.loads(response.read())
        assert response.status == 200
        assert "no-store" in response.headers.get("Cache-Control", "")
        assert body["status"] == "published"
        assert body["offer"]["text"] == publication["text"]
        assert body["offer"]["approval"]["status"] == "approved"
        record("Approved copy served from Docker", httpStatus=200,
               publicationId=body["offer"]["id"])

    with urlopen(base + "/lab7", timeout=10) as response:
        html = response.read().decode("utf-8")
        assert response.status == 200
        assert "Reviewed image examples" in html
        assert "Brighton" in html
        record("Demonstration page served", httpStatus=200)

    for asset in assets:
        with urlopen(base + asset["url"], timeout=10) as response:
            data = response.read()
            assert response.status == 200
            assert hashlib.sha256(data).hexdigest() == asset["sha256"]
            record("Approved image bytes match: " + asset["key"],
                   httpStatus=200, bytes=len(data))

    query = urlencode({
        "url": assets[0]["url"],
        "w": "640",
        "q": "75",
    })
    request = Request(
        base + "/_next/image?" + query,
        headers={"Accept": "image/webp"},
    )
    with urlopen(request, timeout=30) as response:
        data = response.read()
        content_type = response.headers.get("Content-Type", "")
        assert response.status == 200 and content_type.startswith("image/")
        assert len(data) > 0
        record("Framework image optimization works in Docker",
               httpStatus=200, contentType=content_type, bytes=len(data))

    inspection = subprocess.check_output([
        "docker", "exec", container, "node", "-e",
        "const fs=require('node:fs');"
        "console.log(JSON.stringify({"
        "rawAiDirectory:fs.existsSync('/app/docs/lab7/ai'),"
        "localEnvironment:fs.existsSync('/app/.env.local'),"
        "privateDirectory:fs.existsSync('/app/.lab5-private')"
        "}));",
    ], text=True)
    included = json.loads(inspection)
    assert not any(included.values())
    record("Raw AI directory and private configuration excluded", **included)
    passed = True
finally:
    if container:
        subprocess.run(
            ["docker", "stop", "--time", "5", container],
            check=True, capture_output=True, text=True,
        )
        print("Temporary verification container stopped.", flush=True)

    report = {
        "testedAt": datetime.now(timezone.utc).isoformat(),
        "image": "neighborhood-lab7:verify",
        "scope": "Temporary local container; no database credentials or volumes supplied",
        "passed": passed,
        "checks": checks,
    }
    root.mkdir(parents=True, exist_ok=True)
    (root / "docker-runtime.json").write_text(
        json.dumps(report, indent=2) + "\n"
    )
