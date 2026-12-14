import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

settings = {}
for line in Path(".env.local").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        key, value = line.split("=", 1)
        settings[key.strip()] = value.strip()

credentials = [
    settings["SUPABASE_PUBLISHABLE_KEY"],
    settings["SUPABASE_SERVICE_ROLE_KEY"],
]
fixtures = json.loads(Path(".lab5-private/fixtures.json").read_text())
credentials.extend(user["password"] for user in fixtures["users"].values())
assert all(credentials)
needles = [value.encode() for value in credentials]

for name in [".env.local", ".lab5-private/fixtures.json"]:
    assert subprocess.run(
        ["git", "check-ignore", "-q", name]
    ).returncode == 0, "Private configuration must be ignored."

tracked_private = subprocess.check_output([
    "git", "ls-files", "--", ".env.local", ".lab5-private/",
], text=True).strip()
assert not tracked_private, "Private configuration must not be tracked."
assert ".lab5-private/" in Path(".dockerignore").read_text().splitlines()

example = Path(".env.example")
for line in example.read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        _, value = line.split("=", 1)
        assert not value.strip(), "Configuration example must contain blank values."

roots = [Path(".next/static"), Path(".next/dev/static")]
client_files = [
    path
    for root in roots if root.is_dir()
    for path in root.rglob("*") if path.is_file()
]
assert client_files, "Build the application before checking client assets."

for path in client_files:
    data = path.read_bytes()
    assert not any(value in data for value in needles), (
        "A credential appeared in browser assets; do not commit."
    )

names = subprocess.check_output([
    "git", "ls-files", "-z", "--cached", "--others", "--exclude-standard",
]).split(b"\0")
eligible_count = 0
for raw in names:
    if not raw:
        continue
    path = Path(raw.decode())
    if not path.is_file():
        continue
    eligible_count += 1
    data = path.read_bytes()
    assert not any(value in data for value in needles), (
        "A credential appeared in a commit-eligible file; do not commit."
    )

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "passed": True,
    "scope": "Exact current local credential/password values",
    "client_files_checked": len(client_files),
    "commit_eligible_files_checked": eligible_count,
    "private_configuration_ignored": True,
    "private_configuration_tracked": False,
    "private_directory_excluded_from_docker_context": True,
    "configuration_example_values_blank": True,
    "credential_values_in_client_assets": False,
    "credential_values_in_commit_eligible_files": False,
    "credential_values_recorded_in_report": False,
    "history_pattern_scan": "Performed separately with Gitleaks",
}
destination = Path("docs/evidence/lab5/secret-hygiene.json")
destination.write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
print("Saved:", destination)
