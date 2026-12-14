import json
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

private = Path(".lab5-private")
private.mkdir(mode=0o700, exist_ok=True)
private.chmod(0o700)

assert subprocess.run(
    ["git", "check-ignore", "-q", ".lab5-private/probe"]
).returncode == 0, "Private output directory must be ignored."

config = Path("supabase/config.toml")
source = config.read_text()
source, count = re.subn(
    r'^project_id\s*=\s*"[^"]+"',
    'project_id = "neighborhood-listing-platform-lab5"',
    source, count=1, flags=re.MULTILINE,
)
assert count == 1, "Expected local project ID setting."
config.write_text(source)

log_path = private / "supabase-start.log"
descriptor = os.open(
    log_path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600
)
os.chmod(log_path, 0o600)

with os.fdopen(descriptor, "w") as log:
    for env_file, compose_file in [
        (".env.development.local", "docker-compose.yml"),
        (".env.security.local", "docker-compose.prod.yml"),
    ]:
        if Path(env_file).exists() and Path(compose_file).exists():
            print("Pausing earlier local stack:", compose_file, flush=True)
            result = subprocess.run(
                [
                    "docker", "compose", "--env-file", env_file,
                    "-f", compose_file, "stop",
                ],
                stdout=log, stderr=subprocess.STDOUT,
            )
            assert result.returncode == 0, "Could not pause the earlier stack."

    print(
        "Starting local Supabase. Initial image downloads may take several minutes.",
        flush=True,
    )
    excluded = (
        "realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,"
        "edge-runtime,logflare,vector,supavisor"
    )
    result = subprocess.run(
        ["npx", "--no-install", "supabase", "start", "--exclude", excluded],
        stdout=log, stderr=subprocess.STDOUT,
    )

if result.returncode:
    raw = log_path.read_text(errors="replace")
    print("Local Supabase startup failed. Private raw output was not printed.")
    print(json.dumps({
        "exit_code": result.returncode,
        "sqlstates": sorted(set(re.findall(r"SQLSTATE\s+([0-9A-Z]{5})", raw))),
        "disk_space_error": "no space left" in raw.lower(),
        "port_conflict": "port is already allocated" in raw.lower(),
        "image_pull_error": "failed to pull" in raw.lower(),
    }, indent=2))
    sys.exit(1)

status = subprocess.run(
    ["npx", "--no-install", "supabase", "status", "-o", "json"],
    capture_output=True, text=True,
)
assert status.returncode == 0, "Local status check failed; no credentials printed."
values = json.loads(status.stdout)

url = values.get("API_URL", "")
public_key = values.get("ANON_KEY") or values.get("PUBLISHABLE_KEY", "")
service_key = values.get("SERVICE_ROLE_KEY", "")

parsed = urlparse(url)
assert parsed.hostname in {"127.0.0.1", "localhost"} and parsed.port == 54321
assert public_key and service_key, "Expected local API credentials."

env = Path(".env.local")
assert subprocess.run(
    ["git", "check-ignore", "-q", str(env)]
).returncode == 0
assert not subprocess.check_output(
    ["git", "ls-files", "--", str(env)], text=True
).strip()

existing = env.read_text() if env.exists() else ""
old_values = {}
for line in existing.splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        key, value = line.split("=", 1)
        old_values[key.strip()] = value.strip()

old_url = old_values.get("SUPABASE_URL", "")
assert old_url in {"", url, "http://localhost:54321", "http://127.0.0.1:54321"}, (
    "Preserved configuration that may target another project."
)

updates = {
    "SUPABASE_URL": url,
    "SUPABASE_PUBLISHABLE_KEY": public_key,
    "SUPABASE_SERVICE_ROLE_KEY": service_key,
}
lines = [
    line for line in existing.splitlines()
    if not any(line.startswith(key + "=") for key in updates)
]
lines.extend(key + "=" + value for key, value in updates.items())
env.write_text("\n".join(lines).rstrip() + "\n")
env.chmod(0o600)

print("Local Supabase started successfully.")
print("Configured ignored .env.local with local-only server credentials.")
print("Credential values and raw startup output were not printed.")
print("The separate hosted Supabase project was not targeted.")
