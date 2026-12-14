import json
import os
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

settings = {}
for line in Path(".env.local").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        key, value = line.split("=", 1)
        settings[key.strip()] = value.strip()

URL = settings.get("SUPABASE_URL", "").rstrip("/")
PUBLIC_KEY = settings.get("SUPABASE_PUBLISHABLE_KEY", "")
SERVICE_KEY = settings.get("SUPABASE_SERVICE_ROLE_KEY", "")
parsed = urlparse(URL)
assert parsed.scheme == "http"
assert parsed.hostname in {"localhost", "127.0.0.1"} and parsed.port == 54321
assert PUBLIC_KEY and SERVICE_KEY, "Local server credentials are required."
assert 'project_id = "neighborhood-listing-platform-lab5"' in (
    Path("supabase/config.toml").read_text()
), "Expected the isolated Lab 5 project."

def request(path, *, method="GET", data=None, token=None, service=False,
            prefer=None):
    key = SERVICE_KEY if service else PUBLIC_KEY
    headers = {"apikey": key, "Accept": "application/json"}
    bearer = SERVICE_KEY if service else token
    if bearer is None and PUBLIC_KEY.count(".") == 2:
        bearer = PUBLIC_KEY
    if bearer:
        headers["Authorization"] = "Bearer " + bearer
    if prefer:
        headers["Prefer"] = prefer
    if data is not None:
        headers["Content-Type"] = "application/json"

    req = Request(
        URL + path, method=method, headers=headers,
        data=json.dumps(data).encode() if data is not None else None,
    )
    try:
        response = urlopen(req, timeout=20)
    except HTTPError as error:
        response = error

    with response:
        raw = response.read()
        status = response.status
        received_headers = dict(response.headers)
    try:
        body = json.loads(raw) if raw else None
    except json.JSONDecodeError:
        body = None
    return status, body, received_headers

def require(status, expected, label):
    assert status in expected, f"{label}: unexpected HTTP {status}."

def write_private(path, data):
    path = Path(path)
    assert path.parent == Path(".lab5-private")
    descriptor = os.open(
        path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600
    )
    os.chmod(path, 0o600)
    with os.fdopen(descriptor, "w") as file:
        json.dump(data, file, indent=2)
        file.write("\n")

def login(user):
    status, body, _ = request(
        "/auth/v1/token?grant_type=password", method="POST",
        data={"email": user["email"], "password": user["password"]},
    )
    require(status, {200}, "Fictional user sign-in")
    assert body.get("access_token"), "Expected a verified local session."
    return body["access_token"]
