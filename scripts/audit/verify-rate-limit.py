import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import time
from datetime import datetime, timezone
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path("docs/evidence/appsec-wcag")
ROOT.mkdir(parents=True, exist_ok=True)
private = Path(".lab5-private")
assert subprocess.run([
    "git", "check-ignore", "-q", str(private / "probe"),
]).returncode == 0
private.mkdir(mode=0o700, exist_ok=True)
private.chmod(0o700)

try:
    connection = socket.create_connection(("127.0.0.1", 3004), timeout=0.3)
except OSError:
    pass
else:
    connection.close()
    raise SystemExit("Port 3004 is occupied; existing process preserved.")

descriptor = os.open(
    private / "audit-rate-server.log",
    os.O_WRONLY | os.O_CREAT | os.O_TRUNC,
    0o600,
)
statuses = []
samples = []
passed = False

with os.fdopen(descriptor, "w") as log:
    process = subprocess.Popen(
        ["node", "scripts/lab6/start-production.mjs"],
        env={**os.environ, "LAB6_PORT": "3004"},
        stdout=log, stderr=subprocess.STDOUT,
        start_new_session=True,
    )

    try:
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            assert process.poll() is None, (
                "Temporary server exited; its raw log remains private."
            )
            try:
                with socket.create_connection(
                    ("127.0.0.1", 3004), timeout=0.3,
                ):
                    break
            except OSError:
                time.sleep(0.2)
        else:
            raise AssertionError("Temporary server did not become ready.")

        # Invalid context stops before database access.
        # Changing an untrusted proxy header must not create fresh quotas.
        for number in range(1, 103):
            req = Request(
                "http://127.0.0.1:3004/api/lab6/match?propertyId=not-a-uuid",
                headers={
                    "Accept": "application/json",
                    "X-Real-IP": "192.0.2." + str(number),
                },
            )
            try:
                response = urlopen(req, timeout=15)
            except HTTPError as error:
                response = error

            with response:
                status = response.status
                headers = {
                    key.lower(): value
                    for key, value in response.headers.items()
                    if key.lower() in {
                        "x-ratelimit-limit",
                        "x-ratelimit-remaining",
                        "retry-after",
                    }
                }
                body = json.loads(response.read())

            statuses.append(status)
            expected = 400 if number <= 100 else 429
            assert status == expected, (
                f"Request {number}: expected {expected}; got {status}."
            )
            assert headers.get("x-ratelimit-limit") == "100"

            if number > 100:
                assert 1 <= int(headers["retry-after"]) <= 900
                assert headers["x-ratelimit-remaining"] == "0"

            if number in {1, 100, 101, 102}:
                sample = {
                    "request_number": number,
                    "http_status": status,
                    "headers": headers,
                    "response": body,
                }
                samples.append(sample)
                print(json.dumps(sample), flush=True)

        passed = True

    finally:
        try:
            os.killpg(process.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait(timeout=5)

        (ROOT / "rate-limit.json").write_text(json.dumps({
            "tested_at_utc": datetime.now(timezone.utc).isoformat(),
            "passed": passed,
            "audit": "A06:2025 Insecure Design",
            "scope": "Fresh isolated local production-runtime process",
            "counter": "In-memory",
            "redis_tested": False,
            "request_statuses": statuses,
            "raw_response_samples": samples,
            "temporary_server_stopped": process.poll() is not None,
            "database_writes_attempted": False,
        }, indent=2) + "\n")

print("PASS: requests 101 and 102 returned HTTP 429.")
print("PASS: changing untrusted X-Real-IP did not bypass the shared quota.")
print("Temporary server stopped; port 3003 was not restarted.")
