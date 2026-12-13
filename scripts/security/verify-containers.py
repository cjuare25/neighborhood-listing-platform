import json
import stat
import subprocess
from pathlib import Path

compose = [
    "docker", "compose",
    "--env-file", ".env.security.local",
    "-f", "docker-compose.prod.yml",
]
results = {}

for service in ["api", "client", "db", "redis"]:
    container = subprocess.check_output(
        compose + ["ps", "--quiet", service], text=True
    ).strip()
    assert container, f"{service} is not running."

    details = json.loads(subprocess.check_output(
        ["docker", "inspect", container], text=True
    ))[0]

    bindings = details["HostConfig"].get("PortBindings") or {}
    health = details["State"].get("Health", {}).get("Status")
    assert health == "healthy", f"{service} is not healthy."

    if service != "client":
        assert not bindings, f"{service} unexpectedly publishes a port."
    else:
        assert bindings == {
            "8080/tcp": [{"HostIp": "127.0.0.1", "HostPort": "8080"}]
        }, "Unexpected frontend port binding."

    if service in ["api", "client"]:
        assert details["HostConfig"]["ReadonlyRootfs"] is True
        assert details["Config"]["User"] in ["node", "nginx"]
        assert "ALL" in details["HostConfig"]["CapDrop"]
        assert "no-new-privileges:true" in details["HostConfig"]["SecurityOpt"]

    results[service] = {
        "healthy": True,
        "configured_user": details["Config"]["User"],
        "read_only_root_filesystem": details["HostConfig"]["ReadonlyRootfs"],
        "publishes_host_port": bool(bindings),
    }

credential = Path(".env.security.local")
assert stat.S_IMODE(credential.stat().st_mode) == 0o600
assert subprocess.run([
    "git", "check-ignore", "-q", str(credential)
]).returncode == 0

tracked = subprocess.check_output([
    "git", "ls-files", "--", str(credential)
], text=True).strip()
assert not tracked, "Credential file must not be tracked."

subprocess.run(
    compose + [
        "exec", "-T", "api", "node", "-e",
        "if(require('node:fs').existsSync('/app/.env.security.local'))process.exit(1)",
    ],
    check=True,
)

report = {
    "passed": True,
    "scope": "Local hardened Docker stack",
    "services": results,
    "credential_file_mode": "0600",
    "credential_file_ignored": True,
    "credential_file_tracked": False,
    "credential_file_absent_from_app_container": True,
}
Path("docs/evidence/security/container-isolation.json").write_text(
    json.dumps(report, indent=2) + "\n"
)
print(json.dumps(report, indent=2))
