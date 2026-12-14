import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

URL = "http://127.0.0.1:8080/api/properties"

def send(headers=None):
    request = Request(URL, headers=headers or {})
    try:
        response = urlopen(request, timeout=15)
    except HTTPError as error:
        response = error
    with response:
        response.read()
        return response.status, dict(
            (key.lower(), value) for key, value in response.headers.items()
        )

baseline_status, baseline_headers = send()
assert baseline_status == 200, (
    "Baseline must return 200. If already limited, wait for the "
    "15-minute window to expire before rerunning."
)
assert baseline_headers.get("x-ratelimit-limit") == "100"

statuses = []
last_headers = {}

for number in range(105):
    # An untrusted client must not bypass the proxy's IP replacement.
    forged_address = f"192.0.2.{number + 1}"
    status, last_headers = send({
        "X-Real-IP": forged_address,
        "X-Forwarded-For": forged_address,
    })
    statuses.append(status)

assert set(statuses) <= {200, 429}, statuses
assert statuses[-5:] == [429] * 5, statuses[-5:]
assert int(last_headers["retry-after"]) > 0
assert last_headers.get("x-ratelimit-remaining") == "0"

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "scope": "Local hardened Docker stack with Redis rate limiting",
    "passed": True,
    "configured_limit": 100,
    "window_seconds": 900,
    "baseline_status": baseline_status,
    "remaining_after_baseline": int(
        baseline_headers["x-ratelimit-remaining"]
    ),
    "requests_in_burst": len(statuses),
    "status_counts": dict(Counter(statuses)),
    "last_five_statuses": statuses[-5:],
    "retry_after_seconds": int(last_headers["retry-after"]),
    "rotating_forwarded_headers_did_not_bypass_limit": True,
}
Path("docs/evidence/security/rate-limit.json").write_text(
    json.dumps(report, indent=2) + "\n"
)
print(json.dumps(report, indent=2))
